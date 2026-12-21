import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4557, open: false },
});
const base = server.resolvedUrls.local[0],
  errors = [];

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

try {
  const p = await login("admin");
  p.setDefaultTimeout(30000);
  const click = (role, name) =>
    p.getByRole(role, { name, exact: true }).click();
  await click("button", "User management");
  await click("menuitem", "Add patient");
  for (const [label, value] of [
    ["Full name", "Test Portal"],
    ["Email", "test.portal@hms.demo"],
    ["Mobile", "9000000012"],
  ])
    await p.getByLabel(label, { exact: true }).fill(value);
  await click("button", "Save account");
  await click("button", "Confirm");
  await click("link", "Edit & assign roles");
  await click("link", "Cancel");
  await click("button", "Remove user");
  await click("button", "Confirm");
  await click("button", "Reactivate");
  await click("button", "Confirm");
  await p.getByRole("button", { name: "Remove user" }).waitFor();
  const doctor = await login("doctor");
  assert.equal(
    await doctor.getByRole("button", { name: "User management" }).count(),
    0,
  );
  await doctor.goto(base + "administration/users/new");
  await doctor.waitForURL("**/403", { timeout: 20000 });
  assert.deepEqual(errors, []);
  console.log("User flow passed");
} finally {
  console.log(errors.slice(0, 2));
  await browser.close();
  await server.close();
}
