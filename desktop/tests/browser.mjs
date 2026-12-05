import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { checkPdfPreview, checkTwoA4Pages, generate, ops, selectOperation } from "./checks.mjs";

const root = process.env.MATH_TEST_URL || "http://localhost:3000/math-practice-pwa/";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE || "/usr/bin/chromium"
});
try {
  const web = await browser.newPage({ serviceWorkers: "block" });
  const desktop = await browser.newPage();
  const errors = [];
  desktop.on("pageerror", error => errors.push(error.message));
  await web.goto(root);
  await desktop.goto(new URL("desktop/dist/", root).href);
  assert.match(await desktop.locator(".version").innerText(), /Desktop V1\.0\.0/);
  await web.locator("#count").selectOption("20");
  await desktop.locator("#count").selectOption("20");
  for (const op of ops) {
    await selectOperation(web, op);
    await selectOperation(desktop, op);
    assert.deepEqual(await generate(desktop, 20), await generate(web, 20), op);
  }

  await desktop.locator("#count").selectOption("custom");
  await desktop.locator("#customCount").fill("101");
  await desktop.locator("#generateBtn").click();
  assert.match(await desktop.locator("#status").innerText(), /1–100/);
  assert.equal(await desktop.locator(".paper").first().locator(".q").count(), 20);
  await desktop.locator("#customCount").fill("37");
  const original = await generate(desktop, 37);
  await desktop.reload();
  assert.equal(await desktop.locator("#customCount").inputValue(), "37");
  assert.deepEqual(await desktop.locator(".paper").first().locator(".q").allTextContents(), original.questionTexts);
  assert.match(await desktop.locator("#status").innerText(), /已恢复/);
  assert.equal(await desktop.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);

  await checkPdfPreview(desktop);
  checkTwoA4Pages(await desktop.pdf({ preferCSSPageSize: true }));
  await desktop.evaluate(() => {
    window.__TAURI__ = {
      core: { invoke: (command, bytes) => { window.saved = { command, bytes: Array.from(bytes) }; return true; } }
    };
  });
  await desktop.locator("#downloadPdfBtn").click();
  await desktop.locator("#status").filter({ hasText: "PDF 已保存" }).waitFor();
  const saved = await desktop.evaluate(() => window.saved);
  assert.equal(saved.command, "save_pdf");
  assert.equal(Buffer.from(saved.bytes).subarray(0, 8).toString(), "%PDF-1.4");
  checkTwoA4Pages(Buffer.from(saved.bytes));
  assert.deepEqual(errors, []);
  console.log("Chromium: all 7 operations match the seeded web results; custom count, restore, PDF preview, A4 and save IPC payload passed.");
} finally {
  await browser.close();
}
