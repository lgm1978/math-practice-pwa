const $ = (id) => document.getElementById(id);

const OP_SYMBOL = { add: "+", sub: "−", mul: "×", div: "÷" };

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
}

function questionKey(q) {
  let {op,a,b,r,blank} = q;
  if (op === "add" || op === "mul") {
    const x = Math.min(a,b), y = Math.max(a,b);
    return [op,x,y,r,blank].join("|");
  }
  return [op,a,b,r,blank].join("|");
}

function generateSet(opts) {
  const enabled = [];
  for (const op of ["add","sub","mul","div"]) if (opts.enabled[op]) enabled.push(op);
  if (!enabled.length) throw new Error("至少选择一种运算。");

  let weighted = [];
  enabled.forEach(op => {
    const w = Math.max(0, opts.weights[op] || 0);
    const copies = Math.max(1, Math.round(w));
    for (let i=0;i<copies;i++) weighted.push(op);
  });
  if (!weighted.length) weighted = enabled.slice();

  const qs = [];
  const seen = new Set();
  let attempts = 0;
  while (qs.length < opts.count && attempts < opts.count * 600) {
    attempts++;
    const op = weighted[randInt(0, weighted.length-1)];
    const [a,b,r] = makeOne(op, opts.maxN);
    const blank = Math.random() < opts.fillRatio ? (Math.random()<0.5 ? 1 : 2) : 3;
    const q = {op,a,b,r,blank};
    const key = questionKey(q);
    if (opts.noRepeat && seen.has(key)) continue;
    seen.add(key);
    qs.push(q);
  }
  if (qs.length < opts.count) {
    throw new Error(`当前条件下只能生成 ${qs.length} 道不重复题目，请减少题数或提高数值范围。`);
  }
  return qs;
}

function qText(q, answers=false) {
  let a = String(q.a), b = String(q.b), r = String(q.r);
  if (!answers) {
    if (q.blank === 1) a = "(\u00a0\u00a0)";
    else if (q.blank === 2) b = "(\u00a0\u00a0)";
    else r = "____";
  }
  return `${a} ${OP_SYMBOL[q.op]} ${b} = ${r}`;
}

function stats(qs) {
  const s = {add:[0,0],sub:[0,0],mul:[0,0],div:[0,0]};
  qs.forEach(q => {
    s[q.op][0]++;
    if (q.blank === 1 || q.blank === 2) s[q.op][1]++;
  });
  return `加法：${s.add[0]}(${s.add[1]})题　减法：${s.sub[0]}(${s.sub[1]})题　乘法：${s.mul[0]}(${s.mul[1]})题　除法：${s.div[0]}(${s.div[1]})题`;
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
    item.className = "q";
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

function invalidatePdfCache() {
  cachedPdfBlob = null;
  cachedPdfName = "";
}

function collectOptions() {
  const enabled = {};
  const weights = {};
  for (const op of ["add","sub","mul","div"]) {
    enabled[op] = $(`op-${op}`).checked;
    weights[op] = Number($(`w-${op}`).value || 0);
  }
  return {
    enabled,
    weights,
    maxN: Number($("maxN").value),
    count: Number($("count").value),
    setCount: Number($("setCount").value),
    fillRatio: Number($("fillRatio").value)/100,
    noRepeat: $("noRepeat").checked,
    answers: $("answers").checked
  };
}

async function generate() {
  try {
    const opts = collectOptions();
    if (opts.fillRatio < 0 || opts.fillRatio > 1) throw new Error("填空比例应在0–100%之间。");

    if (opts.setCount >= 50 && isMobile()) {
      const ok = confirm(`你选择了 ${opts.setCount} 套。手机一次生成大量页面可能较慢，建议在电脑上生成。仍要继续吗？`);
      if (!ok) return;
    }
    if (opts.setCount >= 50 && opts.answers) {
      const ok = confirm(`将生成 ${opts.setCount * 2} 个A4页面（含答案页），浏览器可能需要一些时间。继续吗？`);
      if (!ok) return;
    }

    const out = $("output");
    out.innerHTML = "";
    lastSets = [];
    lastOptions = opts;
    invalidatePdfCache();
    $("status").textContent = "正在生成，请稍候……";

    for (let i=0;i<opts.setCount;i++) {
      const qs = generateSet(opts);
      lastSets.push(qs);
      out.appendChild(renderPage(qs, i+1, opts.setCount, false));
      if (opts.answers) out.appendChild(renderPage(qs, i+1, opts.setCount, true));

      if (i % 5 === 4) {
        $("status").textContent = `正在生成：${i+1}/${opts.setCount} 套`;
        await new Promise(r => setTimeout(r, 0));
      }
    }

    $("status").textContent = `已生成 ${opts.setCount} 套，共 ${opts.count * opts.setCount} 道题。每次生成都会重新随机出题。`;
    out.scrollIntoView({behavior:"smooth", block:"start"});
  } catch (e) {
    alert(e.message);
    $("status").textContent = "生成失败";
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
  const qPx = 13 * DPI / 72;

  ctx.font = `${qPx}px ${serif}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  qs.forEach((q, i) => {
    const col = Math.floor(i / 25);
    const row = i % 25;
    if (col > 3) return;
    const x = left + col * (colW + gap);
    const y = gridTop + row * rowH + rowH/2;
    ctx.fillText(qText(q, answers), x, y);
  });

  // 底部统计
  const statsPx = 9 * DPI / 72;
  ctx.font = `${statsPx}px ${serif}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "bottom";
  ctx.fillText(stats(qs), left, H - 7*MM);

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
  if (cachedPdfBlob) return {blob:cachedPdfBlob, name:cachedPdfName};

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
  $("status").textContent = `PDF 已生成：${totalPages} 页，约 ${(cachedPdfBlob.size/1024/1024).toFixed(1)} MB。`;
  return {blob:cachedPdfBlob, name:cachedPdfName};
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function exportPdf() {
  try {
    const {blob, name} = await makePdfBlob();
    downloadBlob(blob, name);
    $("status").textContent = `PDF 已生成并开始下载：${name}`;
  } catch (e) {
    if (e.message !== "已取消生成 PDF。") alert(e.message);
  }
}

async function sharePdf() {
  try {
    if (!lastSets.length) {
      alert("请先生成试题。");
      return;
    }

    // 若PDF尚未生成，先生成。某些 iPhone/Safari 在长时间异步生成后会失去“用户手势”，
    // 因此生成成功后若不能立即拉起分享，只需再点一次“分享 PDF”即可。
    const wasCached = !!cachedPdfBlob;
    const {blob, name} = await makePdfBlob();
    const file = new File([blob], name, {type:"application/pdf"});

    if (navigator.share && (!navigator.canShare || navigator.canShare({files:[file]}))) {
      try {
        await navigator.share({
          title: "数学运算练习",
          text: "数学运算练习 PDF",
          files: [file]
        });
        $("status").textContent = "已打开系统分享菜单。可选择微信、文件、AirDrop、邮件等。";
        return;
      } catch (err) {
        if (err && err.name === "AbortError") {
          $("status").textContent = "已取消分享。";
          return;
        }
        if (!wasCached) {
          $("status").textContent = "PDF 已生成。请再点一次“分享 PDF（微信等）”打开系统分享菜单。";
          alert("PDF 已经生成。当前浏览器在生成文件后没有保留分享权限，请再点一次“分享 PDF（微信等）”。");
          return;
        }
      }
    }

    downloadBlob(blob, name);
    $("mobilePrintHelp").classList.add("show");
    $("status").textContent = "当前浏览器不支持直接分享 PDF，已改为下载文件。";
  } catch (e) {
    if (e.message !== "已取消生成 PDF。") alert(e.message);
  }
}

$("generateBtn").addEventListener("click", generate);
$("regenBtn").addEventListener("click", generate);
$("pdfBtn").addEventListener("click", exportPdf);
$("shareBtn").addEventListener("click", sharePdf);
$("printBtn").addEventListener("click", printOrSave);
$("closeHelp").addEventListener("click", closeHelp);

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./service-worker.js").catch(()=>{});
}
