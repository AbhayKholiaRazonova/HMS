import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
const server = await preview({
  preview: { host: "127.0.0.1", open: false, port: 4691 },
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
async function processBill() {
  await act("Accept request");
  await act("Start processing");
  await act("Verify charges");
  await act("Generate invoice");
  await act("Collect payment");
}
try {
  await login("reception");
  await click("New bill");
  await p.getByLabel("Registered patient").selectOption("UH-2041");
  await p.locator("dialog select").last().selectOption("S11");
  await confirm();
  assert.equal(
    await p.getByText("Collect payment", { exact: true }).count(),
    0,
  );
  await login("cashier");
  await p.locator(".ac-line").filter({ hasText: "UH-2041" }).first().click();
  await processBill();
  await p.reload();
  await p.getByText("Paid", { exact: true }).first().waitFor();
  await login("reception");
  await p.locator(".ac-line").filter({ hasText: "UH-2041" }).first().click();
  await act("Confirm handover");
  await login("pharmacist");
  await click("New sale");
  await p.getByLabel("Registered patient").selectOption("UH-2041");
  await p.getByLabel("External prescription reference").fill("DEMO1");
  await p.locator("dialog select").last().selectOption({ index: 1 });
  await confirm();
  await act("Accept prescription");
  await act("Verify prescription");
  await click("Reserve stock");
  await p.getByLabel("Available batch").selectOption({ index: 1 });
  await confirm();
  await act("Dispense");
  await login("cashier");
  await p
    .locator("button.ac-line")
    .filter({ hasText: "Pharmacy" })
    .first()
    .click();
  await processBill();

  assert.deepEqual(errors, []);

  await login("reception");
  await p
    .getByRole("link", { name: "Lab workflow", exact: true })
    .first()
    .click();
  await p.getByRole("button", { name: "New lab request", exact: true }).click();
  const labField = (name) =>
    p
      .locator(".lab-field")
      .filter({ has: p.getByText(name, { exact: true }) })
      .locator("select");
  await labField("Patient").selectOption("UH-2041");
  await labField("Billing visit (optional)").selectOption({ index: 1 });
  await p.locator(".lab-choice").filter({ hasText: "Blood sugar" }).click();
  await p
    .getByRole("button", { name: "Submit to billing", exact: true })
    .click();
  await p.locator("main.lab h2").filter({ hasText: "LAB-" }).first().waitFor();
  await login("cashier");
  await p.locator("button.ac-line").filter({ hasText: "LAB-" }).first().click();
  await act("Accept request");
  await act("Start processing");
  await act("Generate invoice");
  await act("Record payment");
  await act("Complete billing and forward");
  await click("View consolidated statement");
  const statement = await p.locator("dialog pre").innerText();
  assert.match(statement, /Blood sugar/);
  assert.match(statement, /Paracetamol|Dressing/);
  await p.keyboard.press("Escape");
  await login("labassistant");
  await p.locator(".lab-queue button").first().waitFor();
  assert.deepEqual(errors, []);
  console.log("Billing, handover, pharmacy and shared lab charge passed");
} catch (e) {
  console.error(
    e.message,
    errors,
    (await p.locator("body").innerText()).slice(-1100),
  );
  process.exitCode = 1;
} finally {
  await b.close();
  server.httpServer.close();
}
