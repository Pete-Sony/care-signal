import { chromium } from "@playwright/test";

const baseUrl = process.env.CARE_SIGNAL_BASE_URL ?? "http://127.0.0.1:3011";
const browser = await chromium.launch();

const desktop = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await desktop.goto(baseUrl);
await desktop.screenshot({
  path: "/tmp/care-signal-home-desktop.png",
  fullPage: true,
});

const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
});
await mobile.goto(baseUrl);
await mobile.getByRole("button", { name: /I need support now/i }).click();
await mobile.getByRole("button", { name: /A strong urge/i }).click();
await mobile.getByRole("button", { name: "Continue", exact: true }).click();
await mobile
  .getByRole("button", { name: /No immediate danger signs/i })
  .click();
await mobile.getByRole("button", { name: /Stay with me/i }).click();
await mobile.getByRole("button", { name: "Continue", exact: true }).click();
await mobile.getByRole("button", { name: /^Friend/i }).click();
await mobile.getByRole("button", { name: /Calm and direct/i }).click();
await mobile.getByRole("button", { name: /The situation I selected/i }).click();
await mobile.getByRole("button", { name: /The support I want/i }).click();
await mobile.getByRole("button", { name: /Our relationship/i }).click();
await mobile
  .getByRole("button", { name: "I reviewed what will be sent" })
  .click();
await mobile.getByRole("button", { name: "Create paired response" }).click();
await mobile
  .getByRole("heading", { name: "Words for both sides", exact: true })
  .waitFor();
await mobile.screenshot({
  path: "/tmp/care-signal-result-mobile.png",
  fullPage: true,
});

await browser.close();
console.log("Captured desktop home and mobile result screenshots in /tmp.");
