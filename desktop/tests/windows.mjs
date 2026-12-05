import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { copyFile, mkdtemp, mkdir, readFile, readdir } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { chromium } from "playwright-core";
import { checkPdfPreview, checkTwoA4Pages, generate, ops, selectOperation } from "./checks.mjs";

assert.equal(process.platform, "win32", "This test requires Windows with WebView2.");
// Embedded Chromium may advertise the WebView as an "other" CDP target.
process.env.PW_CHROMIUM_ATTACH_TO_OTHER = "1";
const run = promisify(execFile);
const source = resolve(process.env.PORTABLE_DIR || "src-tauri/target/x86_64-pc-windows-msvc/release", "MathPractice.exe");
const work = await mkdtemp(resolve(tmpdir(), "MathPractice-"));
const moved = resolve(work, "Moved folder");
const output = resolve(work, "MathPractice-test.pdf");
await mkdir(moved);
const exe = resolve(moved, "MathPractice.exe");
await copyFile(source, exe);

async function start() {
  const listener = createServer();
  await new Promise((ok, reject) => listener.once("error", reject).listen(0, "127.0.0.1", ok));
  const port = listener.address().port;
  await new Promise(ok => listener.close(ok));
  const app = spawn(exe, [], {
    cwd: moved,
    env: {
      ...process.env,
      WEBVIEW2_USER_DATA_FOLDER: resolve(work, "WebView2 data"),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
        "--remote-debugging-port=" + port + " --remote-debugging-address=127.0.0.1 --disable-background-networking " +
        '--host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE tauri.localhost, EXCLUDE ipc.localhost"'
    },
    stdio: "ignore"
  });

  try {
    const endpoint = "http://127.0.0.1:" + port;
    let observedTargets = [];
    for (let tries = 0; tries < 120; tries++) {
      if (app.exitCode !== null) throw new Error("MathPractice exited during startup.");
      const response = await fetch(endpoint + "/json/list", { signal: AbortSignal.timeout(1000) }).catch(() => null);
      if (response?.ok) observedTargets = await response.json();
      if (observedTargets.some(target => ["page", "other"].includes(target.type))) {
        const browser = await chromium.connectOverCDP(endpoint, { timeout: 10000 });
        const context = browser.contexts()[0];
        const page = context.pages()[0] ?? await context.waitForEvent("page", { timeout: 10000 });
        await page.locator(".version").filter({ hasText: "Desktop V1.0.0" }).waitFor({ timeout: 10000 });
        return { app, browser, page };
      }
      await setTimeout(250);
    }
    throw new Error("WebView2 did not expose the test session. Targets: " +
      JSON.stringify(observedTargets.map(({ type, url }) => ({ type, url }))));
  } catch (error) {
    const diagnostics = await run("powershell.exe", ["-NoProfile", "-Command",
      "Get-Process MathPractice,msedgewebview2 -ErrorAction SilentlyContinue | Format-Table Id,SessionId,ProcessName,MainWindowTitle; " +
      "Get-NetTCPConnection -LocalPort " + port + " -ErrorAction SilentlyContinue | Format-Table LocalAddress,State,OwningProcess"
    ], { timeout: 5000 }).catch(() => null);
    if (diagnostics?.stdout) console.error(diagnostics.stdout);
    app.kill();
    throw error;
  }
}

async function close({ app }) {
  await run("powershell.exe", ["-NoProfile", "-Command",
    "$p = Get-Process -Id " + app.pid + "; if (-not $p.CloseMainWindow()) { exit 1 }; if (-not $p.WaitForExit(10000)) { exit 2 }"
  ], { timeout: 15000 });
}

let session = await start();
try {
  const { page } = session;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  assert.deepEqual(await readdir(moved), ["MathPractice.exe"]);
  const resources = await page.evaluate(async () => {
    const resources = [];
    for (const file of ["index.html", "app.js", "desktop.js", "desktop.css"]) {
      const response = await fetch(file);
      resources.push({ ok: response.ok, url: response.url, length: (await response.text()).length });
    }
    return resources;
  });
  for (const resource of resources) {
    assert.ok(resource.ok && resource.length > 100);
    assert.match(resource.url, /^(?:tauri:\/\/localhost|https?:\/\/tauri\.localhost)\//);
  }
  console.log("The moved EXE started and supplied all four embedded assets with external DNS blocked.");

  await page.locator("#count").selectOption("20");
  for (const op of ops) {
    await selectOperation(page, op);
    await generate(page, 20);
    assert.ok(await page.evaluate(op => lastSets[0].every(q => q.op === op), op));
  }
  await page.locator("#count").selectOption("custom");
  await page.locator("#customCount").fill("37");
  const original = await generate(page, 37);
  await checkPdfPreview(page);

  const save = run("powershell.exe", ["-NoProfile", "-File",
    fileURLToPath(new URL("./save-dialog.ps1", import.meta.url)), "-Destination", output,
    "-AppProcessId", String(session.app.pid)
  ], { timeout: 65000 });
  await Promise.all([save, page.locator("#downloadPdfBtn").click()]);
  await page.locator("#status").filter({ hasText: "PDF 已保存" }).waitFor();
  const pdf = await readFile(output);
  assert.equal(pdf.subarray(0, 8).toString(), "%PDF-1.4");
  checkTwoA4Pages(pdf);
  assert.equal(pdf.length, await page.evaluate(() => cachedPdfBlob.size));

  // Exercise the print button, then verify the same WebView2 print layout via CDP.
  await page.evaluate(() => { window.print = () => { window.printRequested = true; }; });
  await page.locator("#printBtn").click();
  assert.equal(await page.evaluate(() => window.printRequested), true);
  const cdp = await page.context().newCDPSession(page);
  const printed = await cdp.send("Page.printToPDF", { preferCSSPageSize: true });
  checkTwoA4Pages(Buffer.from(printed.data, "base64"));
  assert.deepEqual(errors, []);
  await close(session);

  session = await start();
  assert.equal(await session.page.locator("#customCount").inputValue(), "37");
  assert.deepEqual(await session.page.locator(".paper").first().locator(".q").allTextContents(), original.questionTexts);
  await close(session);
  assert.deepEqual(await readdir(moved), ["MathPractice.exe"]);
  console.log("Windows WebView2: 7 question types, answers, custom count, native PDF save, preview, A4 print layout, graceful close, and restoration passed.");
} finally {
  if (session.app.exitCode === null) session.app.kill();
}
