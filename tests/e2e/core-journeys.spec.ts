import { expect, test, type Page } from "@playwright/test";

async function reachSupportStage(page: Page, path = /I need support now/i) {
  await page.goto("/");
  await page.getByRole("button", { name: path }).click();
  await page.getByRole("button", { name: /A strong urge/i }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}

async function reachConfirmationStage(page: Page) {
  await reachSupportStage(page);
  await page.getByRole("button", { name: /No immediate danger signs/i }).click();
  await page.getByRole("button", { name: /Stay with me/i }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}

async function createIndividualPlan(page: Page) {
  await reachConfirmationStage(page);
  await page.getByRole("button", { name: /^Friend/i }).click();
  await page.getByRole("button", { name: /Calm and direct/i }).click();
  await page.getByRole("button", { name: /The situation I selected/i }).click();
  await page.getByRole("button", { name: /The support I want/i }).click();
  await page.getByRole("button", { name: /Our relationship/i }).click();
  await page
    .getByRole("button", { name: "I reviewed what will be sent" })
    .click();
  await page.getByRole("button", { name: "Create paired response" }).click();
  await expect(
    page.getByRole("heading", { name: "Words for both sides" }),
  ).toBeVisible();
}

test("individual completes the three-stage zero-typing support journey", async ({
  page,
}) => {
  await createIndividualPlan(page);

  await expect(page.getByText("Reviewed fallback")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Choose one safe next action/i }),
  ).toBeVisible();
  await expect(page.getByText("Why this action")).toBeVisible();
  await expect(
    page.getByText("I can stay calm and help with one step", { exact: false }),
  ).toBeVisible();

  await page.getByText("How this was created").click();
  await expect(page.getByText("care-signal-paired-plan-2")).toBeVisible();
  await expect(page.getByText("reviewed_fallback")).toBeVisible();
});

test("caregiver danger observation bypasses generation immediately", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /I’m supporting someone/i }).click();
  await page.getByRole("button", { name: /Something has changed/i }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: /Not responding/i }).click();
  await page
    .getByRole("button", { name: "Show the safest next action" })
    .click();

  await expect(page.getByRole("heading", { name: "Call 112 now" })).toBeVisible();
  await expect(page.getByText(/I can observe: Not responding/)).toBeVisible();
  await expect(page.getByText(/does not place or confirm the call/i)).toBeVisible();
});

test("prevention is a visible individual-led primary path", async ({ page }) => {
  await page.goto("/");
  const prevention = page.getByRole("button", {
    name: /Build a prevention plan/i,
  });
  await expect(prevention).toBeVisible();
  await prevention.click();

  await expect(
    page.getByText("Step 1 of 3 · Role and situation"),
  ).toBeVisible();
  await expect(page.getByText("Social pressure")).toBeVisible();
  await expect(page.getByText("A difficult conversation")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /I need support/i }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("voice transcript conflict requires confirmation and uses safer route", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const track = { stop() {} };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => ({ getTracks: () => [track] }),
      },
    });

    class FakeMediaRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable?: (event: { data: Blob }) => void;
      onstop?: () => void;

      start() {
        this.state = "recording";
      }

      stop() {
        this.state = "inactive";
        this.ondataavailable?.({
          data: new Blob(["voice"], { type: "audio/webm" }),
        });
        this.onstop?.();
      }
    }

    Object.defineProperty(window, "MediaRecorder", {
      configurable: true,
      value: FakeMediaRecorder,
    });
  });
  await page.route("**/api/transcribe", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      status: 200,
      body: JSON.stringify({
        ok: true,
        transcript: "They are not responding and I cannot wake them.",
        safetySignals: ["not_responding"],
      }),
    });
  });

  await reachConfirmationStage(page);
  await page.getByRole("button", { name: /^Friend/i }).click();
  await page.getByRole("button", { name: /Calm and direct/i }).click();
  await page.getByRole("button", { name: /My short voice note/i }).click();
  await page.getByRole("button", { name: "Record voice context" }).click();
  await page.getByRole("button", { name: /Stop recording/i }).click();

  await expect(page.getByText("Safety answers conflict.")).toBeVisible();
  await page
    .getByRole("button", { name: "Confirm safer emergency route" })
    .click();
  await page
    .getByRole("button", { name: "I reviewed what will be sent" })
    .click();
  await page
    .getByRole("button", { name: "Show the safer emergency route" })
    .click();

  await expect(page.getByRole("heading", { name: "Call 112 now" })).toBeVisible();
  await expect(page.getByText(/I can observe: Not responding/)).toBeVisible();
});

test("microphone denial preserves the tap-only path", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          throw new DOMException("Denied", "NotAllowedError");
        },
      },
    });
  });
  await reachConfirmationStage(page);
  await page.getByRole("button", { name: /My short voice note/i }).click();
  await page.getByRole("button", { name: "Record voice context" }).click();
  await expect(
    page.getByText("Microphone access was not granted. Continue with taps."),
  ).toBeVisible();
});

test("share cancellation makes no delivery claim", async ({ page }) => {
  await createIndividualPlan(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async () => {
        throw new DOMException("Cancelled", "AbortError");
      },
    });
  });
  await page.getByRole("button", { name: "Review and share" }).click();
  await expect(
    page.getByText("Sharing was cancelled. Your plan remains here."),
  ).toBeVisible();
});

test("keyboard, semantics, zoom, and offline shell remain usable", async ({
  context,
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium");

  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeVisible();

  const unnamedButtons = await page.locator("button").evaluateAll((buttons) =>
    buttons.filter(
      (button) =>
        !button.textContent?.trim() &&
        !button.getAttribute("aria-label") &&
        !button.getAttribute("aria-labelledby"),
    ).length,
  );
  expect(unnamedButtons).toBe(0);

  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: /Your signal/i }),
  ).toBeVisible();
  await context.setOffline(false);
});
