"use strict";

// The classic script in app.js owns the generator, worksheet layout and PDF bytes.
(() => {
  const storageKey = "MathPracticeDesktop.v1";
  const options = [
    ...document.querySelectorAll(".ops input"),
    ...["maxN", "count", "customCount", "setCount", "fillRatio", "noRepeat", "answers"].map($)
  ];
  const preview = $("pdfPreview");
  const previewPages = $("pdfPreviewPages");
  let images = [];
  let previewUrls = [];

  function updateCustomCount() {
    $("customCountRow").hidden = $("count").value !== "custom";
  }

  const collectWebOptions = collectOptions;
  collectOptions = () => {
    const choices = collectWebOptions();
    if ($("count").value === "custom") {
      const input = $("customCount");
      if (!input.validity.valid) throw new Error("自定义题量须为 1–100 的整数。");
      choices.count = input.valueAsNumber;
    }
    return choices;
  };

  function persist() {
    const settings = Object.fromEntries(options.map(input => [
      input.id, input.type === "checkbox" ? input.checked : input.value
    ]));
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        settings, sets: lastSets, withAnswers: lastOptions?.answers ?? false
      }));
    } catch {
      $("status").textContent += " 设置和试卷暂时无法保存到本机。";
    }
  }

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved) return;
      for (const input of options) {
        const value = saved.settings?.[input.id];
        if (input.type === "checkbox") {
          if (typeof value === "boolean") input.checked = value;
        } else if (typeof value === "string") {
          if (input.tagName !== "SELECT" || Array.from(input.options).some(option => option.value === value)) {
            input.value = value;
          }
        }
      }
      if (!Array.isArray(saved.sets) || saved.sets.length < 1 || saved.sets.length > 100 ||
          typeof saved.withAnswers !== "boolean") return;
      const pages = document.createDocumentFragment();
      saved.sets.forEach((questions, index) => {
        if (!Array.isArray(questions) || questions.length < 1 || questions.length > 100 ||
            !questions.every(q => q && Object.hasOwn(OPERATIONS, q.op))) {
          throw new Error("本地试卷格式无效。");
        }
        pages.appendChild(renderPage(questions, index + 1, saved.sets.length));
        if (saved.withAnswers) {
          pages.appendChild(renderPage(questions, index + 1, saved.sets.length, true));
        }
      });
      $("output").replaceChildren(pages);
      lastSets = saved.sets;
      lastOptions = { answers: saved.withAnswers };
      $("status").textContent = "已恢复上次生成的试卷和当前设置。";
    } catch {
      $("status").textContent = "无法恢复上次的本地数据，可以重新生成试卷。";
    }
  }

  function clearPreview() {
    previewPages.replaceChildren();
    for (const url of previewUrls) URL.revokeObjectURL(url);
    previewUrls = [];
  }

  const invalidateWebPdf = invalidatePdfCache;
  invalidatePdfCache = () => {
    if (preview.open) preview.close();
    clearPreview();
    images = [];
    invalidateWebPdf();
  };

  const buildWebPdf = buildImagePdf;
  buildImagePdf = (pages, width, height) => {
    const pdf = buildWebPdf(pages, width, height);
    images = pages;
    return pdf;
  };

  showPdfReady = () => {
    $("pdfInfo").textContent = cachedPdfName + " · " + (cachedPdfBlob.size / 1024 / 1024).toFixed(1) + " MB";
    $("pdfReady").hidden = false;
  };

  function openPreview() {
    if (!images.length) return;
    if (preview.open) return;
    const pages = document.createDocumentFragment();
    for (const [index, bytes] of images.entries()) {
      const url = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
      const image = document.createElement("img");
      image.alt = "PDF 第 " + (index + 1) + " 页";
      image.loading = index ? "lazy" : "eager";
      image.src = url;
      previewUrls.push(url);
      pages.appendChild(image);
    }
    previewPages.replaceChildren(pages);
    preview.showModal();
    preview.scrollTop = 0;
  }

  async function savePdf() {
    if (!cachedPdfBlob) return;
    const button = $("downloadPdfBtn");
    button.disabled = true;
    try {
      const bytes = new Uint8Array(await cachedPdfBlob.arrayBuffer());
      const saved = await window.__TAURI__.core.invoke("save_pdf", bytes);
      $("status").textContent = saved ? "PDF 已保存到所选位置。" : "已取消保存 PDF。";
    } catch (error) {
      $("status").textContent = "保存失败。 " + (error?.message ?? String(error));
    } finally {
      button.disabled = false;
    }
  }

  function shareHelp() {
    $("status").textContent = "如需通过微信分享，请先另存为 PDF，再在微信中选择该文件发送。";
  }

  async function generateAndSave() {
    const previousSets = lastSets;
    await generate();
    if (lastSets !== previousSets) persist();
  }

  for (const id of ["generateBtn", "regenBtn"]) {
    $(id).removeEventListener("click", generate);
    $(id).addEventListener("click", generateAndSave);
  }
  for (const [id, before, after] of [
    ["downloadPdfBtn", downloadCachedPdf, savePdf],
    ["shareBtn", sharePdf, shareHelp],
    ["shareReadyBtn", shareCachedPdf, shareHelp]
  ]) {
    $(id).removeEventListener("click", before);
    $(id).addEventListener("click", after);
  }
  $("openPdfLink").addEventListener("click", openPreview);
  preview.addEventListener("close", () => {
    if (!preview.open) clearPreview();
  });

  restore();
  updateCustomCount();
  for (const op of Object.keys(OPERATIONS)) $("w-" + op).disabled = !$("op-" + op).checked;
  $("count").addEventListener("change", updateCustomCount);
  for (const input of options) input.addEventListener("change", persist);
})();
