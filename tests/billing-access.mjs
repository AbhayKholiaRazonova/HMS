import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
const server = await preview({
  preview: { host: "127.0.0.1", open: false, port: 4693 },
});
const base = server.resolvedUrls.local[0];
const context = await b.newContext({ viewport: { width: 1440, height: 960 } });
let p;
const errors = [];
async function login(role) {
  if (p) await p.close();
  p = await context.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(20000);
  await p.goto(base + "login");
  await p.locator("[name=identifier]").fill(role);
  await p.locator("[name=password]").fill("Demo@123");
  await p.getByText("Sign in", { exact: true }).click();
  if (role === "admin") {
    await p.locator("[data-input-otp]").fill("123456");
    await p.getByText("Verify code", { exact: true }).click();
    await p.getByRole("button", { name: "Select facility" }).first().click();
  }

  await p
    .getByRole("link", {
      name:
        role === "labassistant"
          ? "Lab workflow"
          : role === "pharmacist"
            ? "Pharmacy"
            : "Billing",
      exact: true,
    })
    .first()
    .click();
  await p
    .locator(role === "labassistant" ? "main.lab" : "main.ac-page")
    .waitFor();
  console.log(role, "opened");
}
const click = (name) =>
  p
    .locator("main.ac-page")
    .getByRole("button", { name, exact: true })
    .first()
    .click();
async function confirm() {
  await click("Confirm");
  await p.locator("dialog").waitFor({ state: "hidden", timeout: 4000 });
}
async function act(name) {
  await click(name);
  await confirm();
}

try {
  await login("admin");
  await p
    .getByText("Service catalogue & pharmacy policy", { exact: true })
    .click();
  await act("Import Riya treatment");
  const riya = p
    .locator("button.ac-line")
    .filter({ hasText: "UH-DEMO-RIYA" })
    .filter({ hasText: "Incoming" })
    .first();
  await riya.click();
  await p.getByText("₹35,400.00", { exact: true }).first().waitFor();
  await p.getByText("₹33,200.00", { exact: true }).first().waitFor();
  await p.goto(base + "accounts");
  await p
    .getByText("Service catalogue & pharmacy policy", { exact: true })
    .click();
  await act("Import demo bills");
  await p
    .getByText(/Demo ·/)
    .first()
    .waitFor();
  await p.goto(base + "administration/users/HM1204/edit");
  await p
    .getByText(/Accounts & Billing/)
    .first()
    .click();
  await p.getByRole("button", { name: "Enable cashier access" }).click();
  await p.getByRole("button", { name: "Save account" }).click();
  await p.getByRole("button", { name: "Confirm", exact: true }).click();
  await p.waitForURL("**/administration/users/HM1204");
  await login("reception");
  await p
    .locator("button.ac-line")
    .filter({ hasText: "Demo ·" })
    .filter({ hasText: "Incoming" })
    .first()
    .click();
  await act("Accept request");
  await act("Start processing");
  await act("Verify charges");
  await act("Generate invoice");
  await act("Collect payment");
  await act("Confirm handover");
  await p.setViewportSize({ width: 390, height: 850 });
  await p.waitForTimeout(400);
  assert.equal(
    await p
      .locator(".ac-page")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Accounts grant, combined desk payment and mobile width verified",
  );
} catch (e) {
  console.error(
    e.message,
    errors,
    (await p.locator("body").innerText()).slice(-900),
  );
  process.exitCode = 1;
} finally {
  await b.close();
  server.httpServer.close();
}
