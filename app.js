const $ = (id) => document.getElementById(id);

const OPERATIONS = {
  add: "加法",
  sub: "减法",
  mul: "乘法",
  div: "除法",
  rem: "余数除法",
  decimal: "小数加减",
  mixed: "混合运算"
};
const OP_SYMBOL = { add: "+", sub: "−", mul: "×", div: "÷" };
const COMPACT_QUESTION_OPS = new Set(["rem", "decimal", "mixed"]);
const WORK_BUTTONS = ["generateBtn", "regenBtn", "pdfBtn", "printBtn"];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function makeOne(op, maxN) {
  if (op === "add") {
    const a = randInt(0, maxN);
    const b = randInt(0, maxN - a);
    return [a, b, a + b];
  }
  if (op === "sub") {
    const a = randInt(0, maxN);
    const b = randInt(0, a);
    return [a, b, a - b];
  }
  if (op === "mul") {
    if (Math.random() < 0.08) {
      const b = randInt(0, maxN);
      return [0, b, 0];
    }
    const a = randInt(1, Math.max(1, Math.floor(Math.sqrt(maxN)) + 4));
    const maxB = Math.max(1, Math.floor(maxN / a));
    const b = randInt(1, maxB);
    return [a, b, a * b];
  }
  if (op === "div") {
    const divisor = randInt(1, Math.max(1, Math.floor(Math.sqrt(maxN)) + 6));
    const maxQ = Math.max(1, Math.floor(maxN / divisor));
    const q = randInt(1, maxQ);
    return [divisor * q, divisor, q];
  }
  if (op === "rem") {
    const b = randInt(2, Math.min(Math.floor(maxN / 2), Math.floor(Math.sqrt(maxN)) + 6));
    const r = randInt(1, Math.floor((maxN - 1) / b));
    const remainder = randInt(1, Math.min(b - 1, maxN - b * r));
    return [b * r + remainder, b, r, remainder];
  }
  if (op === "decimal") {
    const a = randInt(0, maxN * 10);
    const subtract = Math.random() < 0.5;
    const b = randInt(0, subtract ? a : maxN * 10 - a);
    const symbol = subtract ? "−" : "+";
    // 用整数表示十分位，格式化时保留一位小数。
    return [a, b, subtract ? a - b : a + b, symbol];
  }

  const factor = randInt(2, 9);
  const limit = Math.floor(maxN / factor);
  switch (randInt(0, 3)) {
    case 0: {
      const sum = randInt(2, limit);
      const a = randInt(1, sum - 1);
      return [null, null, sum * factor, `(${a}+${sum - a})×${factor}`];
    }
    case 1: {
      const difference = randInt(1, limit);
      const b = randInt(1, maxN - difference);
      return [null, null, difference * factor, `(${b + difference}−${b})×${factor}`];
    }
    case 2: {
      const b = randInt(1, Math.floor((maxN - 1) / factor));
      const a = randInt(1, maxN - b * factor);
      return [null, null, a + b * factor, `${a}+${b}×${factor}`];
    }
    default: {
      const b = randInt(1, limit);
      const a = randInt(b * factor, maxN);
      return [null, null, a - b * factor, `${a}−${b}×${factor}`];
    }
  }
}

function questionKey(q) {
  const {op, a, b, r, detail, blank} = q;
  if (op === "add" || op === "mul" || (op === "decimal" && detail === "+")) {
    let orderedBlank = blank;
    if (blank < 3) {
      if (a > b) orderedBlank = 3 - blank;
      if (a === b) orderedBlank = 1;
    }
    return [op, Math.min(a, b), Math.max(a, b), r, detail, orderedBlank].join("|");
  }
  return [op, a, b, r, detail, blank].join("|");
}

function questionBlank(op, a, b, fillRatio) {
  if (op === "rem" || op === "mixed" || Math.random() >= fillRatio) return 3;
  if (op === "mul") {
    // 已知因数为 0 时，另一个因数不能由乘积唯一确定。
    if (a === 0) return b === 0 ? 3 : 1;
    if (b === 0) return 2;
  }
  return randInt(1, 2);
}

function generateSet(opts) {
  const qs = [];
  const seen = new Set();
  let attempts = 0;
  while (qs.length < opts.count && attempts < opts.count * 600) {
    attempts++;
    const choice = Math.random() * opts.totalWeight;
    const {op} = opts.weightedOps.find(({limit}) => choice < limit)
      || opts.weightedOps[opts.weightedOps.length - 1];
    const [a, b, r, detail] = makeOne(op, opts.maxN);
    const q = {op, a, b, r, detail, blank: questionBlank(op, a, b, opts.fillRatio)};
    if (opts.noRepeat) {
      const key = questionKey(q);
      if (seen.has(key)) continue;
      seen.add(key);
    }
    qs.push(q);
  }
  if (qs.length < opts.count) {
    throw new Error("未能凑齐本套不重复题目。请减少题数、提高数值范围或增加题型。");
  }
  return qs;
}

function qText(q, answers=false) {
  if (q.op === "rem") {
    return `${q.a}÷${q.b} = ${answers ? q.r : "___"} 余 ${answers ? q.detail : "___"}`;
  }
  if (q.op === "mixed") return `${q.detail} = ${answers ? q.r : "____"}`;

  const decimal = q.op === "decimal";
  const format = value => decimal ? (value / 10).toFixed(1) : String(value);
  let a = format(q.a), b = format(q.b), r = format(q.r);
  if (!answers) {
    if (q.blank === 1) a = "(\u00a0\u00a0)";
    else if (q.blank === 2) b = "(\u00a0\u00a0)";
    else r = "____";
  }
  return `${a} ${decimal ? q.detail : OP_SYMBOL[q.op]} ${b} = ${r}`;
}

function stats(qs) {
  const counts = {};
  qs.forEach(({op, blank}) => {
    const count = counts[op] || (counts[op] = {total: 0, fill: 0});
    count.total++;
    if (blank < 3) count.fill++;
  });
  return Object.entries(OPERATIONS)
    .filter(([op]) => counts[op])
    .map(([op, name]) => `${name} ${counts[op].total}(${counts[op].fill})题`)
    .join("　");
}

function renderPage(qs, setNo, totalSets, answers=false) {
  const page = document.createElement("section");
  page.className = "paper";

  const title = document.createElement("h1");
  title.textContent = `数学运算练习${totalSets>1 ? ` 第${setNo}套` : ""}${answers ? "（答案）" : ""}`;
  page.appendChild(title);

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = answers
    ? `题目数：${qs.length}题`
    : `题目数：${qs.length}题　　日期：____年__月__日　　用时：______　　得分：______`;
  page.appendChild(meta);

  const grid = document.createElement("div");
  grid.className = "qgrid";
  qs.forEach(q => {
    const item = document.createElement("div");
    item.className = COMPACT_QUESTION_OPS.has(q.op) ? "q q-compact" : "q";
    item.textContent = qText(q, answers);
    grid.appendChild(item);
  });
  page.appendChild(grid);

  const st = document.createElement("div");
  st.className = "stats";
  st.textContent = stats(qs);
  page.appendChild(st);

  return page;
}

let lastSets = [];
let lastOptions = null;
let cachedPdfBlob = null;
let cachedPdfName = "";
let cachedPdfUrl = "";
let cachedHttpPdfUrl = "";

function invalidatePdfCache() {
  if (cachedPdfUrl) {
    try { URL.revokeObjectURL(cachedPdfUrl); } catch(e) {}
  }
  cachedPdfBlob = null;
  cachedPdfName = "";
  cachedPdfUrl = "";
  cachedHttpPdfUrl = "";
  const box = $("pdfReady");
  if (box) box.hidden = true;
  const hint = $("shareHint");
  if (hint) hint.textContent = "";
  const bh = $("browserHint");
  if (bh) bh.textContent = "";
}

function collectOptions() {
  const weightedOps = [];
  let totalWeight = 0;
  for (const [op, name] of Object.entries(OPERATIONS)) {
    if (!$(`op-${op}`).checked) continue;
    const input = $(`w-${op}`);
    if (!input.validity.valid) throw new Error(`${name}占比应在 0–100% 之间。`);
    const weight = Number(input.value);
    if (weight > 0) {
      totalWeight += weight;
      weightedOps.push({op, limit: totalWeight});
    }
  }
  if (!weightedOps.length) throw new Error("请至少勾选一种题型，并为它设置大于 0% 的占比。");

  const fillInput = $("fillRatio");
  if (!fillInput.validity.valid) throw new Error("填空比例应在 0–100% 之间。");
  return {
    weightedOps,
    totalWeight,
    maxN: Number($("maxN").value),
    count: Number($("count").value),
    setCount: Number($("setCount").value),
    fillRatio: Number(fillInput.value) / 100,
    noRepeat: $("noRepeat").checked,
    answers: $("answers").checked
  };
}

function setBusy(busy) {
  for (const id of WORK_BUTTONS) $(id).disabled = busy;
}

async function generate() {
  setBusy(true);
  try {
    const opts = collectOptions();

    if (opts.setCount >= 50 && isMobile()) {
      const ok = confirm(`你选择了 ${opts.setCount} 套。手机一次生成大量页面可能较慢，建议在电脑上生成。仍要继续吗？`);
      if (!ok) return;
    }
    if (opts.setCount >= 50 && opts.answers) {
      const ok = confirm(`将生成 ${opts.setCount * 2} 个A4页面（含答案页），浏览器可能需要一些时间。继续吗？`);
      if (!ok) return;
    }

    const out = $("output");
    const sets = [];
    const pages = document.createDocumentFragment();
    $("status").textContent = "正在生成，请稍候……";

    for (let i=0;i<opts.setCount;i++) {
      const qs = generateSet(opts);
      sets.push(qs);
      pages.appendChild(renderPage(qs, i+1, opts.setCount, false));
      if (opts.answers) pages.appendChild(renderPage(qs, i+1, opts.setCount, true));

      if (i % 5 === 4) {
        $("status").textContent = `正在生成：${i+1}/${opts.setCount} 套`;
        await new Promise(r => setTimeout(r, 0));
      }
    }

    out.replaceChildren(pages);
    lastSets = sets;
    lastOptions = opts;
    invalidatePdfCache();
    $("status").textContent = `已生成 ${opts.setCount} 套，共 ${opts.count * opts.setCount} 道题。`;
    out.scrollIntoView({behavior:"smooth", block:"start"});
  } catch (e) {
    $("status").textContent = `生成失败。 ${e.message}`;
  } finally {
    setBusy(false);
  }
}

function isQQBrowser() {
  return /MQQBrowser|QQBrowser/i.test(navigator.userAgent);
}
function isMobile() {
  return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
}

function printOrSave() {
  if (!$("output").children.length) {
    alert("请先生成试题。");
    return;
  }

  if (isMobile()) {
    $("mobilePrintHelp").classList.add("show");
    if (!isQQBrowser()) {
      setTimeout(() => {
        try { window.print(); } catch(e) {}
      }, 150);
    }
    return;
  }
  window.print();
}

function closeHelp() {
  $("mobilePrintHelp").classList.remove("show");
}

function timestampName() {
  const d = new Date();
  const p = n => String(n).padStart(2, "0");
  return `数学运算练习_${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.pdf`;
}

function canvasToJpegBytes(canvas, quality=0.86) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async blob => {
      if (!blob) return reject(new Error("PDF页面生成失败。"));
      resolve(new Uint8Array(await blob.arrayBuffer()));
    }, "image/jpeg", quality);
  });
}

function drawPdfPage(canvas, qs, setNo, totalSets, answers=false) {
  const DPI = 150;
  const MM = DPI / 25.4;
  const W = Math.round(210 * MM);
  const H = Math.round(297 * MM);
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;

  const ctx = canvas.getContext("2d", {alpha:false});
  ctx.fillStyle = "#fff";
  ctx.fillRect(0,0,W,H);
  ctx.fillStyle = "#000";

  const serif = '"Songti SC","SimSun","STSong","Noto Serif CJK SC",serif';
  const left = 12 * MM;
  const right = 12 * MM;
  const top = 11 * MM;

  // 标题
  const titlePx = 18 * DPI / 72;
  ctx.font = `700 ${titlePx}px ${serif}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const title = `数学运算练习${totalSets>1 ? ` 第${setNo}套` : ""}${answers ? "（答案）" : ""}`;
  const titleY = top + titlePx;
  ctx.fillText(title, W/2, titleY);

  // 元信息
  const metaPx = 11.5 * DPI / 72;
  ctx.font = `${metaPx}px ${serif}`;
  const meta = answers
    ? `题目数：${qs.length}题`
    : `题目数：${qs.length}题　　日期：____年__月__日　　用时：______　　得分：______`;
  const metaY = titleY + 4*MM + metaPx;
  ctx.fillText(meta, W/2, metaY);

  // 题目区域：和网页版一致，按列填充，每列25行
  const gridTop = metaY + 5*MM;
  const gridHeight = 242 * MM;
  const gap = 6 * MM;
  const usableW = W - left - right;
  const colW = (usableW - 3*gap) / 4;
  const rowH = gridHeight / 25;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  qs.forEach((q, i) => {
    const col = Math.floor(i / 25);
    const row = i % 25;
    if (col > 3) return;
    const x = left + col * (colW + gap);
    const y = gridTop + row * rowH + rowH/2;
    const fontSize = COMPACT_QUESTION_OPS.has(q.op) ? 11 : 13;
    ctx.font = `${fontSize * DPI / 72}px ${serif}`;
    ctx.fillText(qText(q, answers), x, y, colW);
  });

  // 底部统计
  const statsPx = 9 * DPI / 72;
  ctx.font = `${statsPx}px ${serif}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(stats(qs), left, H - 7*MM, usableW);

  return {width:W, height:H};
}

function concatBytes(chunks) {
  let len = 0;
  chunks.forEach(c => len += c.length);
  const out = new Uint8Array(len);
  let pos = 0;
  chunks.forEach(c => { out.set(c, pos); pos += c.length; });
  return out;
}

function textBytes(s) {
  return new TextEncoder().encode(s);
}

function buildImagePdf(jpegs, imgWidth, imgHeight) {
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const n = jpegs.length;
  const objCount = 2 + n * 3;
  const objects = new Array(objCount + 1);

  objects[1] = textBytes("<< /Type /Catalog /Pages 2 0 R >>");
  const kids = [];
  for (let i=0;i<n;i++) kids.push(`${3+i*3} 0 R`);
  objects[2] = textBytes(`<< /Type /Pages /Count ${n} /Kids [${kids.join(" ")}] >>`);

  for (let i=0;i<n;i++) {
    const pageId = 3 + i*3;
    const imgId = 4 + i*3;
    const contentId = 5 + i*3;

    objects[pageId] = textBytes(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );

    const jpg = jpegs[i];
    objects[imgId] = concatBytes([
      textBytes(`<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`),
      jpg,
      textBytes("\nendstream")
    ]);

    const content = `q\n${PAGE_W} 0 0 ${PAGE_H} 0 0 cm\n/Im0 Do\nQ\n`;
    const cb = textBytes(content);
    objects[contentId] = concatBytes([
      textBytes(`<< /Length ${cb.length} >>\nstream\n`),
      cb,
      textBytes("endstream")
    ]);
  }

  const chunks = [];
  let offset = 0;
  const offsets = new Array(objCount + 1).fill(0);

  function push(bytes) {
    chunks.push(bytes);
    offset += bytes.length;
  }

  push(textBytes("%PDF-1.4\n%PWA12\n"));

  for (let id=1; id<=objCount; id++) {
    offsets[id] = offset;
    push(textBytes(`${id} 0 obj\n`));
    push(objects[id]);
    push(textBytes("\nendobj\n"));
  }

  const xrefOffset = offset;
  push(textBytes(`xref\n0 ${objCount+1}\n`));
  push(textBytes("0000000000 65535 f \n"));
  for (let id=1; id<=objCount; id++) {
    push(textBytes(`${String(offsets[id]).padStart(10,"0")} 00000 n \n`));
  }
  push(textBytes(`trailer\n<< /Size ${objCount+1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`));

  return new Blob([concatBytes(chunks)], {type:"application/pdf"});
}

async function makePdfBlob() {
  if (!lastSets.length || !lastOptions) {
    throw new Error("请先生成试题。");
  }
  if (cachedPdfBlob) { await showPdfReady(); return {blob:cachedPdfBlob, name:cachedPdfName}; }

  const totalPages = lastSets.length * (lastOptions.answers ? 2 : 1);
  if (isMobile() && totalPages >= 80) {
    const ok = confirm(`将生成 ${totalPages} 页 PDF。手机可能需要较长时间和较多内存，建议电脑生成。仍要继续吗？`);
    if (!ok) throw new Error("已取消生成 PDF。");
  }

  const canvas = document.createElement("canvas");
  const jpegs = [];
  let size = null;
  let pageNo = 0;

  for (let i=0;i<lastSets.length;i++) {
    size = drawPdfPage(canvas, lastSets[i], i+1, lastSets.length, false);
    jpegs.push(await canvasToJpegBytes(canvas));
    pageNo++;
    $("status").textContent = `正在生成 PDF：${pageNo}/${totalPages} 页`;
    await new Promise(r => setTimeout(r, 0));

    if (lastOptions.answers) {
      size = drawPdfPage(canvas, lastSets[i], i+1, lastSets.length, true);
      jpegs.push(await canvasToJpegBytes(canvas));
      pageNo++;
      $("status").textContent = `正在生成 PDF：${pageNo}/${totalPages} 页`;
      await new Promise(r => setTimeout(r, 0));
    }
  }

  cachedPdfBlob = buildImagePdf(jpegs, size.width, size.height);
  cachedPdfName = timestampName();
  cachedPdfUrl = URL.createObjectURL(cachedPdfBlob);
  await showPdfReady();
  $("status").textContent = `PDF 已生成：${totalPages} 页，约 ${(cachedPdfBlob.size/1024/1024).toFixed(1)} MB。`;
  return {blob:cachedPdfBlob, name:cachedPdfName};
}

function isWeChatBrowser() {
  return /MicroMessenger/i.test(navigator.userAgent);
}

function appBaseUrl() {
  const p = location.pathname.endsWith("/")
    ? location.pathname
    : location.pathname.slice(0, location.pathname.lastIndexOf("/") + 1);
  return location.origin + p;
}

async function storePdfAtSameOrigin(blob, name) {
  // 把 PDF 放到 Cache Storage，由当前作用域的 service worker 直接返回。
  // 这样“打开/下载”使用的是 https://lgm1978.github.io/.../generated-pdf/xxx.pdf，
  // 而不是部分华为/内置浏览器不兼容的 blob:https://... 临时链接。
  if (!("caches" in window) || !("serviceWorker" in navigator)) return "";

  try {
    if (!navigator.serviceWorker.controller) return "";
    const safeName = encodeURIComponent(name);
    const url = appBaseUrl() + "generated-pdf/" + safeName;
    const cache = await caches.open("math-practice-generated-pdf-v1");
    const response = new Response(blob, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename*=UTF-8''${safeName}`,
        "Cache-Control": "no-store"
      }
    });
    await cache.put(url, response);
    cachedHttpPdfUrl = url;
    return url;
  } catch (e) {
    return "";
  }
}

function ensurePdfUrl() {
  if (!cachedPdfBlob) return "";
  if (!cachedPdfUrl) cachedPdfUrl = URL.createObjectURL(cachedPdfBlob);
  return cachedPdfUrl;
}

async function showPdfReady() {
  if (!cachedPdfBlob) return;

  // 优先生成同站点的 HTTPS 临时地址；失败时退回 blob URL
  const httpUrl = cachedHttpPdfUrl || await storePdfAtSameOrigin(cachedPdfBlob, cachedPdfName);
  const url = httpUrl || ensurePdfUrl();

  $("pdfReady").hidden = false;
  $("pdfInfo").textContent = `${cachedPdfName} · ${(cachedPdfBlob.size/1024/1024).toFixed(1)} MB`;
  $("openPdfLink").href = url;
  $("shareHint").textContent = "";

  if (isWeChatBrowser()) {
    $("browserHint").textContent = "检测到微信内置浏览器：这里可能无法正常预览/下载 PDF。请点右上角“…”→“在浏览器打开”，再用华为浏览器、Chrome 或 Edge。";
  } else if (httpUrl) {
    $("browserHint").textContent = "已使用同站点 HTTPS 临时 PDF 地址，兼容性比 blob: 链接更好。";
  } else {
    $("browserHint").textContent = "当前浏览器未启用可用的 Service Worker，已退回 blob: 临时链接。";
  }
}

function downloadCachedPdf() {
  if (!cachedPdfBlob) {
    alert("请先点击“生成 PDF”。");
    return;
  }
  if (isWeChatBrowser()) {
    $("browserHint").textContent = "微信内置浏览器常会阻止 PDF 下载。请点右上角“…”→“在浏览器打开”，再试下载。";
  }
  const a = document.createElement("a");
  if (cachedHttpPdfUrl) {
    // 通过普通导航交给 Service Worker 返回附件。Chromium 的 download
    // 属性会让同站点下载绕过 Service Worker 并访问实际服务器。
    a.href = cachedHttpPdfUrl + "?download=1";
  } else {
    a.href = ensurePdfUrl();
    a.download = cachedPdfName;
  }
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  $("status").textContent = `已请求下载：${cachedPdfName}`;
}

function shareCachedPdf() {
  if (!cachedPdfBlob) {
    alert("请先点击“生成 PDF”，等出现“PDF 已生成”后再分享。");
    return;
  }

  const file = new File([cachedPdfBlob], cachedPdfName, {type:"application/pdf"});
  const shareData = {
    title: "数学运算练习",
    text: "数学运算练习 PDF",
    files: [file]
  };

  if (!navigator.share) {
    $("shareHint").textContent = isWeChatBrowser() ? "微信内置浏览器没有可用的系统文件分享接口。请点右上角“…”→“在浏览器打开”，再用华为浏览器/Chrome/Edge 分享。" : "当前浏览器没有系统文件分享接口。请用“下载 PDF”或“打开 / 预览 PDF”，再从微信发送。";
    $("status").textContent = "当前浏览器不支持直接分享 PDF 文件。";
    return;
  }

  if (navigator.canShare && !navigator.canShare({files:[file]})) {
    $("shareHint").textContent = "当前浏览器支持普通分享，但不支持直接分享 PDF 文件。请先下载/打开 PDF，再从微信发送。";
    $("status").textContent = "当前浏览器不支持 PDF 文件分享。";
    return;
  }

  // 这里不再先 await 生成 PDF，保证 navigator.share 紧跟用户点击，
  // 避免 iPhone / Safari 因“用户激活”失效而不弹系统分享菜单。
  try {
    const p = navigator.share(shareData);
    $("status").textContent = "正在打开系统分享菜单……";
    Promise.resolve(p).then(() => {
      $("status").textContent = "系统分享菜单已调用。";
    }).catch(err => {
      if (err && err.name === "AbortError") {
        $("status").textContent = "已取消分享。";
      } else {
        $("shareHint").textContent = `系统分享没有成功：${err && err.message ? err.message : "当前浏览器不支持该文件分享方式"}。可改用“下载 PDF”。`;
        $("status").textContent = "分享未成功，可改用下载 PDF。";
      }
    });
  } catch (err) {
    $("shareHint").textContent = `系统分享没有成功：${err && err.message ? err.message : "当前浏览器不支持该文件分享方式"}。可改用“下载 PDF”。`;
    $("status").textContent = "分享未成功，可改用下载 PDF。";
  }
}

async function exportPdf() {
  setBusy(true);
  try {
    $("status").textContent = "正在准备 PDF……";
    await makePdfBlob();
    $("status").textContent = `PDF 已生成：${cachedPdfName}`;
    $("pdfReady").scrollIntoView({behavior:"smooth", block:"center"});
  } catch (e) {
    $("status").textContent = e.message;
  } finally {
    setBusy(false);
  }
}

function sharePdf() {
  // V1.2.1 改为“两步式”：PDF 必须先生成，分享按钮才能立即调用系统分享。
  shareCachedPdf();
}

$("generateBtn").addEventListener("click", generate);
$("regenBtn").addEventListener("click", generate);
$("pdfBtn").addEventListener("click", exportPdf);
$("shareBtn").addEventListener("click", sharePdf);
$("downloadPdfBtn").addEventListener("click", downloadCachedPdf);
$("shareReadyBtn").addEventListener("click", shareCachedPdf);
$("printBtn").addEventListener("click", printOrSave);
$("closeHelp").addEventListener("click", closeHelp);

for (const op of Object.keys(OPERATIONS)) {
  const toggle = $(`op-${op}`);
  const weight = $(`w-${op}`);
  toggle.addEventListener("change", () => { weight.disabled = !toggle.checked; });
  weight.disabled = !toggle.checked;
}

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./service-worker.js").catch(()=>{});
}

window.addEventListener("pagehide", () => { if (cachedPdfUrl) { try { URL.revokeObjectURL(cachedPdfUrl); } catch(e) {} } });
