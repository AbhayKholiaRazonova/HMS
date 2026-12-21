import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4552, open: false },
});
const base = server.resolvedUrls.local[0],
  errors = [];
const shots = !!process.env.CARD_SCREENSHOTS;
async function login(name) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto(base + "login");
  await p.locator("[name=identifier]").fill(name);
  await p.locator("[name=password]").fill("Demo@123");
  await p.getByText("Sign in", { exact: true }).click();
  if (name !== "doctor") {
    await p.locator("[data-input-otp]").fill("123456");
    await p.getByText("Verify code", { exact: true }).click();
    await p.getByRole("button", { name: "Select facility" }).first().click();
  }
  await p.getByText("Quick access").waitFor();
  return p;
}
async function capture(p, el, name) {
  await el.locator(".record-card").first().waitFor();
  assert.equal(await el.locator("[data-slot=table]").count(), 0);
  await p.waitForTimeout(550);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert(await el.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
  if (shots) await el.screenshot({ path: "../" + name + ".png" });
}
try {
  const p = await login("admin");
  await p.locator(".doctor-widget .widget-heading button").click();
  const sheet = p.locator("[data-slot=sheet-content]");
  await capture(p, sheet, "doctors-cards");
  await sheet.getByLabel("Next page").click();
  await sheet.getByPlaceholder("Search records").fill("Arjun");
  assert.equal(await sheet.locator(".record-card").count(), 1);
  await sheet.locator(".record-card").first().click();
  await p
    .getByRole("dialog")
    .getByText("Shift", { exact: true })
    .first()
    .waitFor();
  await p.keyboard.press("Escape");
  await sheet.getByPlaceholder("Search records").clear();
  await p.setViewportSize({ width: 390, height: 844 });
  await capture(p, sheet, "doctors-mobile");
  await p.keyboard.press("Escape");
  await p.locator(".appointment-widget .record-card").first().click();
  await p.locator("[data-slot=dialog-content]").waitFor();
  await p.close();
  const d = await login("doctor");
  await d
    .getByRole("link", { name: "My Appointments", exact: true })
    .first()
    .click();
  await capture(d, d.locator(".schedule"), "appointment-cards");
  await d.locator(".visit").first().click();
  await d.getByText("Appointment details").waitFor();
  await d.close();
  const a = await login("sysadmin");
  for (const page of ["users", "roles", "sessions", "access-audit"]) {
    await a.goto(base + "administration/" + page);
    await capture(a, a.locator(".hospital-content"), page + "-cards");
    const card = a.locator(".record-card").first();
    if (page === "sessions") await card.getByText("Revoke").click();
    else await card.click();
    if (page === "users") await a.waitForURL(/users\/HM/);
    if (page === "roles")
      await a.getByText("All roles", { exact: true }).waitFor();
    if (page === "sessions" || page === "access-audit")
      await a.locator("[role=dialog],[role=alertdialog]").first().waitFor();
    console.log(page, "passed");
  }
  assert.deepEqual(errors, []);
  console.log("Cards passed");
} finally {
  console.log(errors.slice(0, 2));
  await browser.close();
  await server.close();
}
