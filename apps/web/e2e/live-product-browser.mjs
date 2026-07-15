import { readFile } from "node:fs/promises";

import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { parseEnvironmentFile } from "../../../scripts/verify-live-integrations.mjs";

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

async function main() {
  const environment = parseEnvironmentFile(
    await readFile(new URL("../.env.local", import.meta.url), "utf8"),
  );
  const supabaseUrl = requireValue(environment, "NEXT_PUBLIC_SUPABASE_URL");
  const secretKey = requireValue(environment, "SUPABASE_SECRET_KEY");
  const razorpayKeyId = requireValue(
    environment,
    "NEXT_PUBLIC_RAZORPAY_KEY_ID",
  );
  const razorpayKeySecret = requireValue(environment, "RAZORPAY_KEY_SECRET");
  const admin = createClient(supabaseUrl, secretKey, clientOptions);
  const runId = crypto.randomUUID();
  const email = `goabrooj-browser-${runId}@example.invalid`;
  const password = `${crypto.randomUUID()}aA9!`;
  const created = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    password,
    user_metadata: { display_name: "Browser Flow Test" },
  });
  if (created.error || !created.data.user) {
    throw new Error(
      `Disposable browser user creation failed: ${created.error?.message}`,
    );
  }

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
    locale: "en-IN",
    timezoneId: "Asia/Kolkata",
  });

  try {
    await page.goto("/auth/sign-in");
    await page.locator("#auth-email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/app$/u);

    await page.goto("/app/onboarding");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Display name").fill("Browser Flow Test");
    await page.getByLabel("Years of experience").fill("3");
    await page
      .getByLabel("Current or most recent role")
      .fill("Customer operations analyst");
    await page
      .getByLabel("Skills, separated by commas")
      .fill("Excel, SQL, customer service");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page
      .getByLabel("Use my profile to provide GoAbrooj services.")
      .check();
    await page
      .getByLabel("Allow model-assisted guidance when enabled.")
      .check();
    await page.getByRole("button", { name: "Save Skill Passport" }).click();
    await page
      .getByText("Your Skill Passport is saved", { exact: false })
      .waitFor();

    await page.goto("/app/roadmap");
    await page.getByRole("button", { name: "Generate my roadmap" }).click();
    const roadmapOutcome = await Promise.race([
      page
        .locator(".roadmap-hero")
        .waitFor({ timeout: 30_000 })
        .then(() => "ready"),
      page
        .locator(".roadmap-error")
        .waitFor({ timeout: 30_000 })
        .then(() => "error"),
    ]);
    if (roadmapOutcome === "error") {
      throw new Error(
        `Roadmap browser flow failed: ${await page.locator(".roadmap-error").innerText()}`,
      );
    }
    const firstProgress = page
      .getByRole("button", { name: "In progress" })
      .first();
    await firstProgress.click();
    const progressHandle = await firstProgress.elementHandle();
    if (!progressHandle)
      throw new Error("Roadmap progress control disappeared.");
    await page.waitForFunction(
      (element) => element.getAttribute("aria-pressed") === "true",
      progressHandle,
      { timeout: 15_000 },
    );

    await page.goto("/app/assistant");
    await page
      .getByLabel("What are you trying to decide or improve?")
      .fill(
        "I work in customer operations. Give me a focused four-week portfolio plan for moving toward product operations.",
      );
    await page.getByRole("button", { name: "Ask Career Desk" }).click();
    const coachOutcome = await Promise.race([
      page
        .locator(".coach-result")
        .waitFor({ timeout: 30_000 })
        .then(() => "ready"),
      page
        .locator(".coach-error")
        .waitFor({ timeout: 30_000 })
        .then(() => "error"),
    ]);
    if (coachOutcome === "error") {
      throw new Error(
        `Career Desk browser flow failed: ${await page.locator(".coach-error").innerText()}`,
      );
    }
    await page.getByText("Working plan").waitFor();

    await page.goto("/app/settings");
    await page.getByLabel("Reduce interface motion").check();
    await page.getByLabel("Product news and offers").check();
    await page.getByRole("button", { name: "Save preferences" }).click();
    await page.getByText("Your preferences are saved.").waitFor();

    await page.goto("/pricing");
    const reviewCheckout = page
      .getByRole("button", { name: "Review Checkout terms" })
      .first();
    await reviewCheckout.waitFor({ timeout: 20_000 });
    const checkoutResponsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/billing/subscriptions") &&
        response.request().method() === "POST",
      { timeout: 30_000 },
    );
    await reviewCheckout.click();
    const checkoutResponse = await checkoutResponsePromise;
    const checkoutPayload = await checkoutResponse.json();
    const providerSubscriptionId = checkoutPayload.checkout?.subscriptionId;
    if (!checkoutResponse.ok() || typeof providerSubscriptionId !== "string") {
      throw new Error(
        `Razorpay test subscription creation failed with HTTP ${checkoutResponse.status()}.`,
      );
    }
    const checkoutReview = page.getByRole("region", {
      name: "Checkout terms",
    });
    await checkoutReview.waitFor({ timeout: 30_000 });
    await checkoutReview.getByText("Test mode", { exact: true }).waitFor();
    await checkoutReview
      .getByRole("button", { name: "Authorize in Razorpay" })
      .waitFor({ state: "visible" });

    const cancellation = await fetch(
      `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(providerSubscriptionId)}/cancel`,
      {
        method: "POST",
        headers: {
          authorization: `Basic ${Buffer.from(`${razorpayKeyId}:${razorpayKeySecret}`).toString("base64")}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ cancel_at_cycle_end: 0 }),
      },
    );
    if (!cancellation.ok) {
      throw new Error(
        `Razorpay test subscription cleanup failed with HTTP ${cancellation.status}.`,
      );
    }

    console.log(
      "PASS product-browser-live: sign-in, age-neutral onboarding, roadmap, Career Desk, preferences, and Razorpay test subscription lifecycle verified",
    );
  } finally {
    await browser.close();
    await admin.auth.admin.deleteUser(created.data.user.id);
  }
}

await main();
