import { expect, test } from "@playwright/test";

test("account creation validates matching passwords before provider work", async ({
  page,
}) => {
  await page.goto("/auth/sign-up");

  await page.getByLabel("Email address").fill("preview@example.com");
  await page.getByLabel("Password", { exact: true }).fill("strong-password-1");
  await page.getByLabel("Confirm password").fill("different-password-2");
  await page.getByRole("button", { name: "Create my account" }).click();

  await expect(page.getByRole("status")).toContainText(
    "two matching passwords",
  );
  await expect(page).toHaveURL(/\/auth\/sign-up$/);
});

test("password visibility control works without changing the value", async ({
  page,
}) => {
  await page.goto("/auth/sign-up");
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("strong-password-1");

  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("strong-password-1");

  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
});
