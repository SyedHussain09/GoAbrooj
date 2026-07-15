import { readFile } from "node:fs/promises";

import { createClient } from "@supabase/supabase-js";

import { parseEnvironmentFile } from "../../../scripts/verify-live-integrations.mjs";

const PRIVATE_BUCKET = "user-documents-quarantine";
const clientOptions = {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
};

function requireValue(environment, name) {
  const value = environment[name]?.trim();
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

function assertNoError(error, step) {
  if (error) throw new Error(`${step} failed: ${error.message}`);
}

async function main() {
  const environment = parseEnvironmentFile(
    await readFile(new URL("../.env.local", import.meta.url), "utf8"),
  );
  const supabaseUrl = requireValue(environment, "NEXT_PUBLIC_SUPABASE_URL");
  const publishableKey = requireValue(
    environment,
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  );
  const secretKey = requireValue(environment, "SUPABASE_SECRET_KEY");
  if (environment.UPLOADS_ENABLED !== "true") {
    throw new Error("UPLOADS_ENABLED must be true for this live test.");
  }

  const admin = createClient(supabaseUrl, secretKey, clientOptions);
  const runId = crypto.randomUUID();
  const password = `${crypto.randomUUID()}aA9!`;
  const users = [];
  let storagePath;

  try {
    for (const label of ["owner", "other"]) {
      const email = `goabrooj-${label}-${runId}@example.invalid`;
      const { data, error } = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        password,
        user_metadata: { display_name: `GoAbrooj ${label} test` },
      });
      assertNoError(error, `create ${label} test user`);
      if (!data.user)
        throw new Error(`create ${label} test user returned no user.`);

      const client = createClient(supabaseUrl, publishableKey, clientOptions);
      const signIn = await client.auth.signInWithPassword({ email, password });
      assertNoError(signIn.error, `${label} password sign-in`);
      if (signIn.data.user?.id !== data.user.id) {
        throw new Error(`${label} sign-in returned the wrong identity.`);
      }
      users.push({ client, id: data.user.id });
    }

    const [owner, other] = users;
    for (const [label, user] of [
      ["owner", owner],
      ["other", other],
    ]) {
      const profile = await user.client
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .single();
      assertNoError(profile.error, `${label} profile trigger`);
    }

    const crossUserProfile = await owner.client
      .from("profiles")
      .select("id")
      .eq("id", other.id);
    assertNoError(crossUserProfile.error, "cross-user profile query");
    if (crossUserProfile.data.length !== 0) {
      throw new Error("Profile RLS exposed another user's row.");
    }

    const preferenceUpdate = await owner.client.rpc(
      "update_user_preferences",
      {
        p_reduced_motion: true,
        p_email_service_messages: false,
        p_email_marketing: true,
      },
    );
    assertNoError(preferenceUpdate.error, "update private preferences");
    const preferences = await owner.client
      .from("user_preferences")
      .select(
        "reduced_motion,email_service_messages,email_marketing,updated_at",
      )
      .single();
    assertNoError(preferences.error, "read updated preferences");
    if (
      !preferences.data.reduced_motion ||
      preferences.data.email_service_messages ||
      !preferences.data.email_marketing
    ) {
      throw new Error("Preference update did not persist the selected values.");
    }
    const marketingConsent = await owner.client
      .from("user_consents")
      .select("granted")
      .eq("purpose", "marketing")
      .order("recorded_at", { ascending: false })
      .limit(1)
      .single();
    assertNoError(marketingConsent.error, "read marketing consent event");
    if (!marketingConsent.data.granted) {
      throw new Error("Marketing preference did not append a consent event.");
    }

    const payload = Buffer.from(
      "%PDF-1.4\n% GoAbrooj live storage check\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n",
      "utf8",
    );
    const intentId = crypto.randomUUID();
    storagePath = `${owner.id}/${intentId}.pdf`;
    const reservation = await owner.client.rpc(
      "reserve_document_upload_intent",
      {
        p_byte_length: payload.byteLength,
        p_content_type: "application/pdf",
        p_intent_id: intentId,
        p_storage_path: storagePath,
      },
    );
    assertNoError(reservation.error, "reserve upload intent");

    const signed = await owner.client.storage
      .from(PRIVATE_BUCKET)
      .createSignedUploadUrl(storagePath, { upsert: false });
    assertNoError(signed.error, "create signed upload capability");
    if (!signed.data?.token) {
      throw new Error("Signed upload capability returned no token.");
    }

    const anonymous = createClient(supabaseUrl, publishableKey, clientOptions);
    const upload = await anonymous.storage
      .from(PRIVATE_BUCKET)
      .uploadToSignedUrl(storagePath, signed.data.token, payload, {
        contentType: "application/pdf",
        upsert: false,
      });
    assertNoError(upload.error, "signed private upload");

    const ownerDownload = await owner.client.storage
      .from(PRIVATE_BUCKET)
      .download(storagePath);
    assertNoError(ownerDownload.error, "owner private download");
    if (!ownerDownload.data || ownerDownload.data.size !== payload.byteLength) {
      throw new Error("Owner download did not match the uploaded object.");
    }

    const anonymousDownload = await anonymous.storage
      .from(PRIVATE_BUCKET)
      .download(storagePath);
    if (!anonymousDownload.error) {
      throw new Error("Anonymous access unexpectedly read a private object.");
    }

    const crossUserDownload = await other.client.storage
      .from(PRIVATE_BUCKET)
      .download(storagePath);
    if (!crossUserDownload.error) {
      throw new Error("Cross-user access unexpectedly read a private object.");
    }

    const removal = await owner.client.storage
      .from(PRIVATE_BUCKET)
      .remove([storagePath]);
    assertNoError(removal.error, "owner private delete");
    storagePath = undefined;

    for (const user of users) {
      const signOut = await user.client.auth.signOut({ scope: "global" });
      assertNoError(signOut.error, "global sign-out");
      const session = await user.client.auth.getSession();
      assertNoError(session.error, "post-sign-out session check");
      if (session.data.session)
        throw new Error("Global sign-out retained a session.");
    }

    console.log(
      "PASS auth-storage-live: Auth, preferences, consent, and private Storage verified",
    );
  } finally {
    if (storagePath) {
      await admin.storage.from(PRIVATE_BUCKET).remove([storagePath]);
    }
    for (const user of users) {
      await admin.auth.admin.deleteUser(user.id);
    }
  }
}

await main();
