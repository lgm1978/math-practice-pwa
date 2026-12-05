import assert from "node:assert/strict";

export const ops = ["add", "sub", "mul", "div", "rem", "decimal", "mixed"];

export async function selectOperation(page, selected) {
  await page.evaluate(({ ops, selected }) => {
    for (const op of ops) {
      const box = document.getElementById("op-" + op);
      box.checked = op === selected;
      box.dispatchEvent(new Event("change", { bubbles: true }));
    }
    Math.random = (() => {
      let state = 54321;
      return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
      };
    })();
  }, { ops, selected });
}

export async function generate(page, count) {
  await page.locator("#generateBtn").click();
  await page.locator("#status").filter({ hasText: "道题。" }).waitFor();
  const papers = page.locator(".paper");
  assert.equal(await papers.count(), 2);
  assert.match(await papers.nth(1).locator("h1").innerText(), /答案/);
  const questionTexts = await papers.nth(0).locator(".q").allTextContents();
  const answerTexts = await papers.nth(1).locator(".q").allTextContents();
  assert.equal(questionTexts.length, count);
  assert.equal(answerTexts.length, count);
  assert.ok(questionTexts.every((text, index) => text !== answerTexts[index]));
  return { questionTexts, answerTexts };
}

export function checkTwoA4Pages(pdf) {
  const mediaBoxes = Array.from(pdf.toString("latin1").matchAll(
    /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g
  ));
  assert.equal(mediaBoxes.length, 2);
  for (const [, width, height] of mediaBoxes) {
    assert.ok(Math.abs(Number(width) - 595.28) < 1);
    assert.ok(Math.abs(Number(height) - 841.89) < 1);
  }
}

export async function checkPdfPreview(page) {
  await page.locator("#pdfBtn").click();
  await page.locator("#pdfReady").waitFor({ state: "visible" });
  await page.locator("#openPdfLink").click();
  await page.locator("#pdfPreview").waitFor({ state: "visible" });
  assert.equal(await page.locator("#pdfPreviewPages img").count(), 2);
  await page.waitForFunction(() => document.querySelector("#pdfPreviewPages img")?.naturalWidth > 0);
  await page.getByRole("button", { name: "关闭预览" }).click();
  await page.locator("#pdfPreview").waitFor({ state: "hidden" });
}
