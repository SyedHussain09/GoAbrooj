import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const publicPages = [
  { path: "/", title: /build a career.*that travels well/i },
  {
    path: "/guides",
    title: /career and abroad guidance that starts with evidence/i,
  },
  { path: "/methodology", title: /separates facts, estimates/i },
  {
    path: "/official-sources",
    title: /know where every important claim comes from/i,
  },
  {
    path: "/learning",
    title: /free learning, without questionable course lists/i,
  },
  { path: "/pricing", title: /clear terms before any authorization/i },
  { path: "/contact", title: /support that reaches a real inbox/i },
] as const;

for (const publicPage of publicPages) {
  test(`${publicPage.path} is responsive and WCAG 2.1 AA clean @a11y`, async ({
    page,
  }) => {
    const response = await page.goto(publicPage.path);

    expect(
      response,
      `No navigation response for ${publicPage.path}`,
    ).not.toBeNull();
    expect(
      response?.ok(),
      `${publicPage.path} returned ${response?.status()}`,
    ).toBe(true);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("main")).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 1, name: publicPage.title }),
    ).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(
      hasHorizontalOverflow,
      `${publicPage.path} overflows horizontally`,
    ).toBe(false);

    const accessibilityScan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    expect(
      accessibilityScan.violations,
      JSON.stringify(accessibilityScan.violations, null, 2),
    ).toEqual([]);
  });
}

test("a visitor can open the evidence registry from the primary navigation", async ({
  page,
}) => {
  await page.goto("/");
  const desktopNavigation = page.getByRole("navigation", { name: "Primary" });

  if (await desktopNavigation.isVisible()) {
    await desktopNavigation
      .getByRole("link", { name: "Official sources" })
      .click();
  } else {
    await page.locator('summary[aria-label="Open navigation"]').click();
    await page
      .getByRole("navigation", { name: "Mobile navigation" })
      .getByRole("link", { name: "Official sources" })
      .click();
  }

  await expect(page).toHaveURL(/\/official-sources$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /know where every important claim comes from/i,
    }),
  ).toBeVisible();
});

test("the homepage opens real product routes without a fake workspace", async ({
  page,
}) => {
  await page.goto("/");

  for (const [label, href] of [
    ["Career Desk", "/app/assistant"],
    ["Role comparison", "/app/recommendations"],
    ["Career Roadmap", "/app/roadmap"],
    ["Free learning", "/learning"],
    ["Official sources", "/official-sources"],
  ] as const) {
    await expect(
      page.locator(`a[href="${href}"]`).filter({ hasText: label }).last(),
    ).toHaveAttribute("href", href);
  }

  await expect(page.getByText("Workspace preview")).toHaveCount(0);
  await expect(
    page.getByText("A focused system, not another wall of advice."),
  ).toHaveCount(0);
});
