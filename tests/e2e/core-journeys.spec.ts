import { expect, test } from "@playwright/test";

async function chooseAndContinue(
  page: import("@playwright/test").Page,
  choice: string,
) {
  await page.getByRole("button", { name: new RegExp(choice, "i") }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}

test("individual completes the primary zero-typing support journey", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /I need support now/i }).click();

  await expect(
    page.getByRole("heading", { name: "What kind of moment is this?" }),
  ).toBeVisible();

  await chooseAndContinue(page, "A strong urge");
  await chooseAndContinue(page, "No immediate danger signs");
  await chooseAndContinue(page, "Stay with me");
  await chooseAndContinue(page, "Friend");
  await chooseAndContinue(page, "Calm and direct");

  await page
    .getByRole("button", { name: /The situation I selected/i })
    .click();
  await page.getByRole("button", { name: /The support I want/i }).click();
  await page.getByRole("button", { name: /Our relationship/i }).click();
  await page.getByRole("button", { name: "Create paired response" }).click();

  await expect(
    page.getByRole("heading", { name: "Words for both sides" }),
  ).toBeVisible();
  await expect(page.getByText("Reviewed fallback")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Choose one safe next action/i }),
  ).toBeVisible();
  await expect(page.getByText("Why this action")).toBeVisible();
});

test("caregiver observes danger and bypasses generation", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: /I’m supporting someone/i })
    .click();
  await chooseAndContinue(page, "Something has changed");

  await page.getByRole("button", { name: /Not responding/i }).click();
  await page
    .getByRole("button", { name: "Show the safest next action" })
    .click();

  await expect(page.getByRole("heading", { name: "Call 112 now" })).toBeVisible();
  await expect(page.getByText(/I can observe: Not responding/)).toBeVisible();
  await expect(page.getByText(/does not place or confirm the call/i)).toBeVisible();
});

test("prevention rehearsal remains individual-led", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: /Practise my support plan for later/i })
    .click();

  await expect(
    page.getByRole("heading", { name: "What kind of moment is this?" }),
  ).toBeVisible();
  await expect(page.getByText("Social pressure")).toBeVisible();
  await expect(page.getByText("A difficult conversation")).toBeVisible();
});
