import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4599, open: false },
});
const base = server.resolvedUrls.local[0],
  errors = [];

async function login(name) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(50000);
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
  for (const title of ["Emergency", "Laboratory", "Pharmacy stock"]) {
    await p.getByRole("link", { name: title, exact: true }).first().click();
    await p
      .getByRole("heading", { name: title, exact: true })
      .first()
      .waitFor();
    await p.locator(".dashboard .record-card").first().waitFor();
  }
  await p.goto(base + "dashboard");
  console.log("Clinical services passed");
  await p.getByRole("button", { name: "View Doctor Availability" }).click();
  const doctorCards = p.getByRole("dialog").first();
  await doctorCards.getByText("Weekly consultation hours").first().waitFor();
  await doctorCards
    .getByText(/Mon, Wed, Fri · 9:00 AM/)
    .first()
    .waitFor();
  await doctorCards
    .getByRole("link", { name: "View Appointments" })
    .first()
    .click();
  await p.getByText(/Scheduled \d+ · Arrived/).waitFor();
  await p.goBack();
  for (const label of ["OPD patients", "IPD patients"]) {
    await p.getByText(label, { exact: true }).first().click();
    const sheet = p.getByRole("dialog").first();
    await sheet.locator(".record-card").first().getByText(/UHID/).waitFor();
    await sheet.getByRole("button", { name: "Filters" }).click();
    await p.getByRole("combobox", { name: "All doctors", exact: true }).click();
    const option = p.getByRole("option", { name: /Dr .* · [0-9]+/ }).first();
    const doctor = (await option.innerText()).split(" · ")[0];
    await option.click();
    await p.keyboard.press("Escape");
    await sheet
      .locator(".record-card")
      .first()
      .getByText(doctor, { exact: true })
      .waitFor();
    await sheet.locator(".record-card").first().getByRole("link").click();
    await p.getByRole("tab", { name: "Care history" }).click();
    await p.getByText("Treatment journey", { exact: true }).waitFor();
    assert.equal(await p.getByRole("dialog").count(), 0);
    await p.goBack();
  }
  console.log("Doctor schedule and OPD/IPD passed");
  await p.getByText("248", { exact: true }).first().click();
  const cards = p.locator(".patient-visit");
  await cards.first().getByText("Dr Arjun Menon", { exact: true }).waitFor();
  assert.equal(await cards.first().getAttribute("data-tone"), "red");
  assert.equal(await cards.nth(1).getAttribute("data-tone"), "amber");
  assert.equal(await cards.nth(2).getAttribute("data-tone"), "blue");
  await cards.first().getByText("View", { exact: true }).click();
  await p.getByText("Patient details", { exact: true }).first().waitFor();
  await p.goBack();
  await p.getByText("Incoming patients", { exact: true }).click();
  await p.getByRole("dialog").first().waitFor();
  const visit = p.getByRole("dialog").first().locator(".record-card").first();
  await visit.getByText("Mira Anand", { exact: true }).waitFor();
  await visit.getByText(/UH-2041/).waitFor();
  await visit.getByText("Dr Arjun Menon", { exact: true }).waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("dialog").first().waitFor({ state: "hidden" });
  assert.equal(
    await p
      .locator(".dashboard")
      .getByText(/Revenue/i)
      .count(),
    0,
  );
  await p.getByRole("link", { name: "Revenue", exact: true }).first().click();
  await p.getByRole("heading", { name: "Revenue & collections" }).waitFor();
  console.log("Revenue passed");
  await p.getByRole("link", { name: "Doctor Management" }).first().click();
  await p.getByRole("button", { name: "Add doctor" }).click();
  for (const [k, v] of Object.entries({
    "Full name": "Dr Test K",
    Qualification: "MBBS",
    "Years of experience": "8",
    "Consultation fee (₹)": "600",
    "Registration number": "QA-222",
  }))
    await p.getByLabel(k, { exact: true }).fill(v);
  await p.getByLabel("Specialization", { exact: true }).click();
  await p.getByRole("option", { name: "Cardiologist", exact: true }).click();
  await p.getByRole("button", { name: "Save doctor" }).first().click();
  await p.getByText("Create doctor login", { exact: true }).waitFor();
  await p.getByRole("link", { name: "Dashboard", exact: true }).first().click();
  await p.getByRole("link", { name: "Doctor Management" }).first().click();
  await p.getByText("Dr Test K", { exact: true }).first().waitFor();
  console.log("Directory passed");
  const doc = await login("doctor");
  await doc
    .getByRole("navigation", { name: "Doctor shortcuts" })
    .getByText("My patients")
    .click();
  await doc.locator(".record-card").first().getByRole("link").click();
  await doc.getByRole("tab", { name: "Clinical notes" }).click();
  await doc.getByText("Vital signs", { exact: true }).waitFor();
  await doc.getByRole("tab", { name: "Tests & medicines" }).click();
  assert.equal(
    await doc.getByRole("tab", { name: "Assign doctor" }).count(),
    0,
  );
  console.log("Doctor patient page passed");
  await doc.close();
  const pa = await login("pa1");
  await pa
    .getByText(/Dr Arjun Menon · Cardiac care/)
    .first()
    .waitFor();
  await pa
    .getByRole("link", { name: "Book appointment", exact: true })
    .first()
    .click();
  await pa.getByText("Dr Arjun Menon", { exact: true }).first().waitFor();
  assert.equal(await pa.getByText("Dr Sneha Rao", { exact: true }).count(), 0);
  const click = async (name) =>
    pa.getByRole("button", { name, exact: true }).first().click();
  await pa
    .getByRole("button", { name: /open · Next/ })
    .first()
    .click();
  await click("Continue");
  await click("11:15");
  await click("Continue");
  await pa
    .getByRole("button", { name: /Mira Anand/ })
    .first()
    .click();
  await click("Continue");
  await click("Confirm booking");
  await pa.getByText("Appointment confirmed", { exact: true }).waitFor();
  await pa.goto(base + "doctors", { waitUntil: "commit" });
  await pa.waitForURL("**/403");
  await p.getByRole("link", { name: "Dashboard", exact: true }).first().click();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByText("Urgent patients", { exact: true }).waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log("Meeting checks passed");
} finally {
  console.log(errors.slice(0, 3));
  await browser.close();
  await server.close();
}
