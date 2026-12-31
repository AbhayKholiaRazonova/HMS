import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
const server = await preview({
  preview: { host: "127.0.0.1", open: false, port: 4689 },
});
const base = server.resolvedUrls.local[0];
const context = await b.newContext({ viewport: { width: 1440, height: 960 } });
let p;
const errors = [];
async function login(role) {
  if (p) await p.close();
  p = await context.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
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
      name: role === "patient" ? "My lab reports" : "Lab workflow",
      exact: true,
    })
    .first()
    .click();
  await p.locator("main.lab").waitFor();
  console.log(role, "opened");
}
const click = async (name, confirmation = false) => {
  await p
    .locator("main.lab")
    .getByRole("button", { name, exact: true })
    .first()
    .click();
  if (confirmation)
    await p.getByRole("button", { name: "Confirm", exact: true }).click();
};
const field = (name) =>
  p.locator(".lab-field").filter({ has: p.getByText(name, { exact: true }) });
async function open() {
  await p.locator(".lab-queue button").first().click();
  await p.locator("main.lab h2").filter({ hasText: "LAB-" }).first().waitFor();
}
async function accept(role) {
  await login(role);
  await open();
  await click("Accept request");
  await click("Start processing");
}
try {
  await login("doctor");
  await click("New lab request");
  await field("Patient").locator("select").selectOption("UH-2041");
  await field("Existing encounter")
    .locator("select")
    .selectOption("ENCOUNTERS-0001");
  await p.locator(".lab-choice").filter({ hasText: "Blood sugar" }).click();
  await click("Submit to billing");
  await p.locator("main.lab h2").filter({ hasText: "LAB-" }).first().waitFor();
  await accept("cashier");
  await click("Generate invoice");
  await field("Payment amount").locator("input").fill("200");
  await click("Record payment", true);
  await click("Complete billing and forward");
  await p.getByText("Complete billing and forward · Saved").waitFor();
  await accept("labassistant");
  await click("Generate test checklist");
  await click("Mark sample collected");
  await click("Forward collected samples");
  await p.getByText("Forward collected · Saved").waitFor();
  await accept("lab");
  await click("Confirm receipt");
  await click("Start test");
  await p
    .locator(".lab-field")
    .filter({ hasText: "Numeric" })
    .locator("input")
    .fill("0");
  await click("Save result draft");
  await p.getByText("Save result draft · Saved").waitFor();
  await p.reload();
  await click("Submit for verification");
  await p.getByText("Submit for verification · Saved").waitFor();
  await login("patient");
  await open();
  assert.equal(await p.getByText("Download released report").count(), 0);
  await accept("labverifier");
  await field("Review remarks and interpretation")
    .locator("input")
    .fill("Demo review only");
  await click("Approve");
  await click("Authorize", true);
  await click("Release report", true);
  await p.getByText("Release · Saved").waitFor();
  await login("patient");
  await open();
  await click("Download released report");
  assert.equal(await p.getByText("Audit history", { exact: false }).count(), 0);
  await login("doctor");
  await open();
  await click("Acknowledge report");
  await field("Clinical observation").locator("input").fill("Demo reviewed");
  await click("Mark reviewed");
  await p.getByText("Mark reviewed · Saved").waitFor();
  await login("admin");
  await p.locator("table button").first().click();
  await p.getByText("Workflow timeline").waitFor();
  await p.getByText("Audit history", { exact: false }).first().click();
  await p.getByText("Mark reviewed", { exact: false }).first().waitFor();

  await login("reception");
  await click("New lab request");
  await click("New patient");
  for (const [name, value] of Object.entries({
    "Full name": "Demo Walkin",
    Mobile: "9887766554",
    Age: "26",
    Address: "Demo address",
    "Emergency contact": "9887766553",
  }))
    await field(name).locator("input").fill(value);
  await click("Register patient");
  await field("Prescription source").locator("select").selectOption("External");
  await field("External doctor").locator("input").fill("Demo Referrer");
  await p.locator(".lab-choice").filter({ hasText: "X-Ray" }).click();
  await click("Save draft");
  await p.getByText("Save draft · Saved").waitFor();
  await click("Generate lab request");
  await p.getByText("Generate · Saved").waitFor();
  await click("Submit to billing");
  await p.getByText("Submit to billing · Saved").waitFor();
  await accept("cashier");
  await click("Generate invoice");
  await field("Payment amount").locator("input").fill("600");
  await click("Record payment", true);
  await click("Complete billing and forward");
  await p.getByText("Complete billing and forward · Saved").waitFor();
  await accept("imaging");
  await click("Confirm screening");
  await click("Start test");
  await p
    .locator(".lab-field")
    .filter({ hasText: "Findings" })
    .locator("input")
    .fill("Demo study");
  await click("Submit for verification");
  await p.getByText("Submit for verification · Saved").waitFor();
  await accept("radiologist");
  await field("Review remarks and interpretation")
    .locator("input")
    .fill("Demo review");
  await click("Approve");
  await click("Authorize", true);
  await click("Release report", true);
  await p.getByText("Release · Saved").waitFor();
  await accept("reception");
  const download = p.waitForEvent("download");
  await click("Download released report");
  await download;
  await click("Confirm patient handover", true);
  await p.getByText(/Handed to patient by/).first().waitFor();
  await login("admin");
  await p.locator("table button").first().click();
  await p.getByText("Workflow timeline").waitFor();
  assert.ok((await p.locator("main.lab").innerText()).includes("Demo Walkin"));
  assert.deepEqual(errors, []);
  console.log("Shared request verified across all laboratory roles");
} catch (e) {
  console.error(
    e.message,
    errors,
    (await p.locator("body").innerText()).slice(-1300),
  );
  process.exitCode = 1;
} finally {
  await b.close();
  server.httpServer.close();
}
