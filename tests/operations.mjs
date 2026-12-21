import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4587, open: false },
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
  if (name === "admin") {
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
  await p.goto(base + "work/20");
  await p.getByText("Generate summary").click();
  await p.getByText(/57.1%/).waitFor();
  await p.getByRole("button", { name: "Mark reviewed" }).click();
  await p.getByText("Review history").waitFor();
  await p.getByRole("button", { name: "Export reviewed JSON" }).waitFor();
  await p.getByRole("button", { name: "Dry run", exact: true }).click();
  await p.getByText("Preview", { exact: true }).first().waitFor();
  await p.goto(base + "work/16");
  await p.getByText("Financial statements", { exact: false }).first().waitFor();
  await p.getByRole("combobox").filter({ hasText: "Trial balance" }).click();
  await p.getByRole("option", { name: "Balance sheet" }).click();
  await p.getByText("Equity including result").waitFor();
  await p.goto(base + "work/21");
  await p.getByRole("button", { name: "Add department" }).click();
  await p.getByLabel("Department", { exact: true }).fill("Endocrinology");
  await p.getByRole("button", { name: "Review", exact: true }).click();
  await p.getByRole("button", { name: "Confirm", exact: true }).click();
  await p.getByText("Saved", { exact: true }).first().waitFor();
  await p.reload();
  await p
    .getByText(/Family Medicine.*Endocrinology/)
    .first()
    .waitFor();
  await p.goto(base + "work/7");
  const board = p.getByRole("region", { name: "Bed availability" });
  await board.getByRole("button", { name: /Available/ }).click();
  await board.getByText("BEDS-0013").waitFor();
  assert.equal(await board.getByText("BEDS-0001").count(), 0);
  await board.getByRole("button", { name: /All beds/ }).click();
  await board.getByLabel("Search beds").fill("BEDS-0001");
  assert.equal(await board.locator("strong").count(), 1);
  await board.getByLabel("Search beds").clear();
  await p.setViewportSize({ width: 390, height: 844 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1440, height: 900 });
  const bed = p
    .locator('[data-slot="card"] > strong')
    .filter({ hasText: "BEDS-0001" })
    .locator("..");
  await bed.getByRole("button", { name: "Confirm vacancy" }).click();
  await p
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await bed.getByRole("button", { name: "Mark as clean" }).click();
  await p
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await bed.getByText("Available", { exact: true }).waitFor();
  await p.reload();
  await bed.getByText("Available", { exact: true }).waitFor();
  console.log("Bed cleaning and refresh passed");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(base + "work/3");
  await p.locator(".record-card").first().waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  const reception = await login("reception");
  await reception.goto(base + "work/3");
  const press = (name) =>
    reception.getByRole("button", { name, exact: true }).click();
  await press("Register patient");
  const department = reception.getByLabel("Select department", { exact: true });
  await department.click();
  await reception
    .getByRole("option", { name: "General Surgery", exact: true })
    .click();
  await reception.getByRole("button", { name: /Dr Jai Nair/ }).click();
  await department.click();
  await reception
    .getByRole("option", { name: "Cardiology", exact: true })
    .click();
  const dialog = reception.getByRole("dialog");
  assert.equal(await dialog.getByText("Dr Jai Nair").count(), 0);
  const arjun = dialog.getByRole("button", { name: /Dr Arjun Menon/ });
  await arjun.getByText(/open slots/).waitFor();
  await arjun.click();
  for (const [label, v] of Object.entries({
    "Full name": "Test Person",
    Mobile: "9000000334",
    Age: "32",
    Address: "Example Lane",
    "Emergency contact": "9000000335",
  }))
    await reception.getByLabel(label, { exact: true }).fill(v);
  for (const [label, v] of [
    ["Gender", "Female"],
    ["reminder consent", "No"],
  ]) {
    await reception.getByLabel("Select " + label, { exact: true }).click();
    await reception.getByRole("option", { name: v, exact: true }).click();
  }
  await press("Review");
  await press("Confirm");
  await reception.getByRole("heading", { name: "Test Person" }).waitFor();
  await reception
    .getByText("Dr Arjun Menon", { exact: true })
    .first()
    .waitFor();
  await reception
    .getByText(/Patient number .*UH-/)
    .first()
    .waitFor();
  await reception.locator('input[type="file"]').setInputFiles({
    name: "training.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Fictional consent"),
  });
  await reception.getByText("training.txt").waitFor();
  assert.equal(
    await reception
      .getByRole("button", { name: "Book appointment", exact: true })
      .count(),
    0,
  );
  await reception.goto(base + "work/4");
  await press("Week");
  await reception
    .getByText(/open ·/)
    .first()
    .waitFor();
  await press("Day");
  assert(
    await reception
      .getByRole("button", { name: /10:15 Available/ })
      .first()
      .isDisabled(),
  );
  await reception.goto(base + "booking");
  await reception.waitForURL("**/403");
  const d = await login("doctor");
  await d.goto(base + "work/21");
  await d.waitForURL("**/403", { timeout: 8000 });
  assert.deepEqual(errors, []);
  console.log("Operations browser checks passed");
} finally {
  console.log(errors.slice(0, 2));
  await browser.close();
  await server.close();
}
