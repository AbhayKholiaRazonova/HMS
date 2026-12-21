import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
import { users, password, otp } from "../src/mocks/data.js";
import { definitions } from "../src/config/roles.js";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4198, open: false },
});
const base = server.resolvedUrls.local[0];
const page = await browser.newPage(),
  errors = [];
page.setDefaultTimeout(30000);
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("framenavigated", (f) => {
  if (f.url().includes("login")) console.log(f.url());
});
try {
  for (const u of [users[18], ...users.slice(0, 18), ...users.slice(19, 21)]) {
    await page.goto(base + "login");
    await page.locator("[name=identifier]").fill(u.email);
    await page.locator("[name=password]").fill(password);
    await page.getByText("Sign in", { exact: true }).click();
    if (u.mfa) {
      await page.locator("[data-input-otp]").fill(otp);
      await page.getByText("Verify code", { exact: true }).click();
    }
    if (u.facilities.length > 1)
      await page
        .getByRole("button", { name: "Select facility" })
        .first()
        .click();
    await page
      .getByText(
        definitions.find((r) => r.id === u.roles[0]).name + " overview",
        { exact: false },
      )
      .first()
      .waitFor();
    await page.getByText("Quick access").waitFor();
    await page.reload();
    await page.getByText("Quick access").waitFor();
    const hrefs = await page
      .locator("a")
      .evaluateAll((nodes) => [...new Set(nodes.map((x) => x.href))]);
    assert(
      hrefs.length >= definitions.find((r) => r.id === u.roles[0]).nav.length,
    );
    for (const url of hrefs) {
      await page.goto(url);
      await page.locator("h1").first().waitFor();
      assert.equal(page.url(), url);
    }
    console.log(u.id, hrefs.length);
    if (u.id === "HM1202") {
      await page.goto(base + "profile");
      await page.getByRole("button", { name: /Arjun|DAM/ }).click();
      await page.getByText("Expire session (demo)").click();
      await page.waitForURL("**/session-expired");
      await page.getByText("Sign in again", { exact: true }).click();
      await page.locator("[name=identifier]").fill(u.email);
      await page.locator("[name=password]").fill(password);
      await page.getByText("Sign in", { exact: true }).click();
      await page.waitForURL("**/profile");
      await page.goto(base + "administration/users");
      await page.waitForURL("**/403");
      await page.goto(base + "dashboard");
      for (const width of [390, 820, 1366]) {
        await page.setViewportSize({ width, height: 850 });
        await page.getByLabel("Toggle theme").click();
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
    }
    await page.evaluate(() => {
      sessionStorage.clear();
      localStorage.clear();
    });
  }
  assert.deepEqual(errors, []);
} finally {
  console.log(
    errors.slice(0, 3),
    page.url(),
    (await page.locator("body").innerText()).slice(0, 900),
  );
  await browser.close();
  await server.close();
}
