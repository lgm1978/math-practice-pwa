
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

    if (opts.setCount >= 50 && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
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
    $("status").textContent = "正在生成，请稍候……";

    // 分批生成，避免手机/浏览器看起来“卡死”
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

$("generateBtn").addEventListener("click", generate);
$("regenBtn").addEventListener("click", generate);
$("printBtn").addEventListener("click", printOrSave);
$("closeHelp").addEventListener("click", closeHelp);

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./service-worker.js").catch(()=>{});
}
