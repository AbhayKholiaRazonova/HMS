import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
import { definitions } from "../src/config/roles.js";
const browser = await chromium.launch({ channel: "msedge" });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4299, open: false },
});
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } }),
  errors = [];
p.setDefaultTimeout(20000);
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const text = (t) => p.getByText(t, { exact: true }).first();
try {
  await p.goto(server.resolvedUrls.local[0] + "login");
  await p.locator("[name=identifier]").fill("admin");
  await p.locator("[name=password]").fill("Demo@123");
  await text("Sign in").click();
  await p.locator("[data-input-otp]").fill("123456");
  await text("Verify code").click();
  await p.getByRole("button", { name: "Select facility" }).first().click();
  await text("248").waitFor();
  await p.locator(".dashboard .recharts-surface").first().waitFor();
  await text("248").click();
  await p
    .getByRole("dialog")
    .getByText("View", { exact: true })
    .first()
    .click();
  await p.getByText("Patient details", { exact: true }).first().waitFor();
  await p.goBack();
  await text("Export report").click();
  const pending = p.waitForEvent("download");
  await text("Download CSV").click();
  assert((await pending).suggestedFilename().endsWith(".csv"));
  await p.keyboard.press("Escape");
  await p.evaluate(() => {
    window.print = () => {
      window.testReport = document.getElementById("summary-print")?.innerText;
    };
  });
  await text("Export report").click();
  await text("Print report").click();
  await p.waitForFunction(() => window.testReport?.includes("248"));
  await p.keyboard.press("Escape");
  await text("Mark read").click();
  await text("Acknowledge").click();
  await p
    .locator(".alert-state")
    .filter({ hasText: "Acknowledged" })
    .first()
    .waitFor();
  const alerts = p.locator(".alert-panel");
  await alerts.locator(".alert-link").first().click();
  await p.getByRole("dialog").getByText("Assigned to").waitFor();
  await p.keyboard.press("Escape");
  await alerts.getByText("View all").click();
  const sheet = p.locator("[data-slot=sheet-content]");
  await sheet.locator(".alert-link").first().waitFor();
  assert.equal(await sheet.locator("table").count(), 0);
  await sheet.locator(".alert-link").first().click();
  await p.getByText("Reported at", { exact: true }).waitFor();
  await p.keyboard.press("Escape");
  await p.waitForTimeout(400);
  await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "Refresh", exact: true }).click();
  await text("Dashboard refreshed").waitFor();
  await p.getByRole("combobox").filter({ hasText: "Today" }).first().click();
  await p.getByRole("option", { name: "Yesterday" }).click();
  await text("53").waitFor();
  await p.getByRole("combobox").filter({ hasText: "Yesterday" }).click();
  await p.getByRole("option", { name: "Today", exact: true }).click();
  await text("248").waitFor();
  for (const section of [
    "Patients",
    "Capacity",
    "Emergency & OT",
    "Diagnostics",
    "Supplies",
    "Insurance",

    "Alerts",
    "Overview",
  ]) {
    await p
      .locator(".dashboard")
      .getByRole("button", { name: section, exact: true })
      .first()
      .click();
    await p.waitForTimeout(250);
    assert(await p.locator("h1").count());
  }
  for (const width of [390, 820, 1440]) {
    await p.setViewportSize({ width, height: 850 });
    await p.getByLabel("Toggle theme").click();
    await p.waitForTimeout(500);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow at " + width,
    );
  }
  for (const d of definitions.slice(1, -1)) {
    await text("View as Role").click();
    await p.getByRole("option", { name: d.name, exact: true }).click();
    await text(d.name + " overview").waitFor();
    await text("Quick access").waitFor();
    assert.equal(
      await p.getByText("Export report", { exact: true }).count(),
      0,
    );
    console.log(d.id);
  }
  await text("Exit Role Preview").click();
  await text("248").waitFor();
  await p.waitForFunction(() =>
    JSON.parse(localStorage.getItem("hms.demo")).audit.some(
      (e) => e.action === "Role preview ended" && e.target === "CAREGIVER",
    ),
  );
  assert.equal(
    await p.evaluate(
      () => JSON.parse(localStorage.getItem("hms.demo")).sessions.at(-1).uid,
    ),
    "HM1201",
  );
  assert.deepEqual(errors, []);
} finally {
  console.log(
    errors.slice(0, 3),
    (await p.locator("body").innerText()).slice(0, 550),
  );
  await browser.close();
  await server.close();
}
