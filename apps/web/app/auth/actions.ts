"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";

import { publicEnvironment } from "@/lib/environment";
import { resolveAuthRedirectOrigin } from "@/lib/auth/redirect-origin";
import { inspectCurrentServerEnvironment } from "@/lib/server-environment";
import { classifyAuthFailure } from "@/lib/supabase/auth-errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message: string;
}

const credentialsSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(10).max(128),
});
const signUpCredentialsSchema = credentialsSchema
  .extend({ confirmation: z.string().min(10).max(128) })
  .refine((value) => value.password === value.confirmation, {
    path: ["confirmation"],
  });
const emailSchema = z.object({ email: z.email().max(254) });
const passwordUpdateSchema = z
  .object({
    password: z.string().min(10).max(128),
    confirmation: z.string().min(10).max(128),
  })
  .refine((value) => value.password === value.confirmation);

function readCredentials(formData: FormData) {
  return credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
}

function readSignUpCredentials(formData: FormData) {
  return signUpCredentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
}

async function getSafeAuthRedirectOrigin(): Promise<string> {
  return resolveAuthRedirectOrigin(
    publicEnvironment.NEXT_PUBLIC_APP_URL,
    (await headers()).get("origin"),
  );
}

function providerFailure(error: unknown): AuthActionState {
  const kind = classifyAuthFailure(error);
  if (kind === "rate_limited") {
    return {
      status: "error",
      message: "Too many attempts. Wait and try again.",
    };
  }
  if (kind === "unavailable") {
    return {
      status: "error",
      message: "Secure account services are temporarily unavailable.",
    };
  }
  if (kind === "verification_required") {
    return { status: "error", message: "Verify your email before signing in." };
  }
  return {
    status: "error",
    message: "Sign-in could not be completed with those details.",
  };
}

export async function signInAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = readCredentials(formData);
  if (!parsed.success)
    return { status: "error", message: "Check the email and password format." };
  const client = await createServerSupabaseClient();
  if (!client)
    return {
      status: "error",
      message: "Secure sign-in is not configured yet.",
    };
  try {
    const { error } = await client.auth.signInWithPassword(parsed.data);
    if (error) return providerFailure(error);
  } catch (error) {
    return providerFailure(error);
  }
  redirect("/app");
}

export async function signUpAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = readSignUpCredentials(formData);
  if (!parsed.success)
    return {
      status: "error",
      message:
        "Use a valid email and two matching passwords of at least 10 characters.",
    };
  const client = await createServerSupabaseClient();
  if (!client)
    return {
      status: "error",
      message: "Secure account creation is not configured yet.",
    };

  try {
    const redirectOrigin = await getSafeAuthRedirectOrigin();
    const { error } = await client.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `${redirectOrigin}/auth/callback?next=/app/onboarding`,
      },
    });
    if (error) {
      const kind = classifyAuthFailure(error);
      if (kind === "rate_limited" || kind === "unavailable") {
        return providerFailure(error);
      }
    }
  } catch (error) {
    return providerFailure(error);
  }
  return {
    status: "success",
    message:
      "If this address can be registered, a verification message will arrive shortly.",
  };
}

export async function magicLinkAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = emailSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success)
    return { status: "error", message: "Enter a valid email." };
  const client = await createServerSupabaseClient();
  if (!client)
    return {
      status: "error",
      message: "Secure sign-in is not configured yet.",
    };
  try {
    const redirectOrigin = await getSafeAuthRedirectOrigin();
    const { error } = await client.auth.signInWithOtp({
      email: parsed.data.email,
      options: {
        emailRedirectTo: `${redirectOrigin}/auth/callback?next=/app`,
        shouldCreateUser: false,
      },
    });
    if (error) {
      const kind = classifyAuthFailure(error);
      if (kind === "rate_limited" || kind === "unavailable")
        return providerFailure(error);
    }
  } catch (error) {
    return providerFailure(error);
  }
  return {
    status: "success",
    message:
      "If this account can use email sign-in, a secure link will arrive shortly.",
  };
}

export async function requestPasswordResetAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = emailSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success)
    return { status: "error", message: "Enter a valid email." };
  const client = await createServerSupabaseClient();
  if (!client)
    return {
      status: "error",
      message: "Password reset is not configured yet.",
    };
  try {
    const redirectOrigin = await getSafeAuthRedirectOrigin();
    const { error } = await client.auth.resetPasswordForEmail(
      parsed.data.email,
      {
        redirectTo: `${redirectOrigin}/auth/callback?next=/auth/update-password`,
      },
    );
    if (error) {
      const kind = classifyAuthFailure(error);
      if (kind === "rate_limited" || kind === "unavailable")
        return providerFailure(error);
    }
  } catch (error) {
    return providerFailure(error);
  }
  return {
    status: "success",
    message:
      "If the account exists, a password-reset message will arrive shortly.",
  };
}

export async function updatePasswordAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = passwordUpdateSchema.safeParse({
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Use two matching passwords of at least 10 characters.",
    };
  }
  const client = await createServerSupabaseClient();
  if (!client)
    return {
      status: "error",
      message: "Password reset is not configured yet.",
    };
  try {
    const { error } = await client.auth.updateUser({
      password: parsed.data.password,
    });
    if (error) return providerFailure(error);
    await client.auth.signOut({ scope: "global" });
  } catch (error) {
    return providerFailure(error);
  }
  redirect("/auth/sign-in?notice=password-updated");
}

export async function googleSignInAction() {
  const inspection = inspectCurrentServerEnvironment();
  if (!inspection.success || !inspection.environment.GOOGLE_OAUTH_ENABLED) {
    redirect("/auth/sign-in?error=oauth-disabled");
  }
  const client = await createServerSupabaseClient();
  if (!client) redirect("/auth/sign-in?error=configuration");

  let providerUrl: string | undefined;
  try {
    const redirectOrigin = await getSafeAuthRedirectOrigin();
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${redirectOrigin}/auth/callback?next=/app`,
      },
    });
    if (!error) providerUrl = data.url;
  } catch {
    providerUrl = undefined;
  }
  redirect(providerUrl ?? "/auth/sign-in?error=service");
}

export async function signOutAction() {
  const client = await createServerSupabaseClient();
  if (client) {
    try {
      await client.auth.signOut({ scope: "global" });
    } catch {
      // The caller is still returned to the public site without provider detail.
    }
  }
  redirect("/");
}
