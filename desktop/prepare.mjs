import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const dist = new URL("./dist/", import.meta.url);
const icons = new URL("./src-tauri/icons/", import.meta.url);
await Promise.all([mkdir(dist, { recursive: true }), mkdir(icons, { recursive: true })]);

// Fail the build if a web update invalidates the desktop adapter's anchors.
function replaceOnce(source, from, to) {
  const index = source.indexOf(from);
  if (index === -1 || source.indexOf(from, index + from.length) !== -1) {
    throw new Error("无法应用桌面适配，请检查网页版的标记：" + from);
  }
  return source.slice(0, index) + to + source.slice(index + from.length);
}

const readWebSource = async name => (await readFile(new URL(name, root), "utf8")).replaceAll("\r\n", "\n");

let html = await readWebSource("index.html");
for (const [from, to] of [
  ['<title>运算练习出题系统</title>', '<title>MathPractice Desktop V1.0.0</title>'],
  ['<link rel="manifest" href="manifest.json">', '<link rel="stylesheet" href="desktop.css">'],
  ['<link rel="apple-touch-icon" href="icon-192.png">', ''],
  ['<div class="version">PWA V1.3.0</div>', '<div class="version">MathPractice Desktop V1.0.0 · 基于 PWA V1.3.0</div>'],
  ['<option selected>100</option></select></div>',
    '<option selected>100</option><option value="custom">自定义</option></select></div>\n'
    + '      <div class="row" id="customCountRow" hidden><label for="customCount">自定义题量</label>'
    + '<input id="customCount" type="number" value="30" min="1" max="100" required> 道</div>'],
  ['<a id="openPdfLink" class="pdf-link" href="#" target="_blank" rel="noopener">打开 / 预览 PDF</a>',
    '<button id="openPdfLink">预览 PDF</button>'],
  ['id="downloadPdfBtn">下载 PDF', 'id="downloadPdfBtn">另存为 PDF'],
  ['id="shareBtn">分享 PDF（微信等）', 'id="shareBtn">微信分享帮助'],
  ['id="shareReadyBtn">分享 PDF（微信等）', 'id="shareReadyBtn">微信分享帮助'],
  ['<script src="app.js?v=1.3.0"></script>',
    '<dialog id="pdfPreview" aria-labelledby="pdfPreviewTitle">\n'
    + '  <div class="preview-bar"><strong id="pdfPreviewTitle">PDF 预览</strong>'
    + '<form method="dialog"><button>关闭预览</button></form></div>\n'
    + '  <div id="pdfPreviewPages"></div>\n</dialog>\n'
    + '<script src="app.js"></script>\n<script src="desktop.js"></script>']
]) html = replaceOnce(html, from, to);

let js = await readWebSource("app.js");
js = replaceOnce(
  js,
  'if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {\n'
    + '  navigator.serviceWorker.register("./service-worker.js").catch(()=>{});\n}',
  "// The desktop build serves its assets from the executable."
);

// Windows supports a PNG image inside an ICO container.
const png = await readFile(new URL("icon-192.png", root));
const width = png.readUInt32BE(16);
const height = png.readUInt32BE(20);
if (width > 256 || height > 256) throw new Error("Windows 图标尺寸超出 ICO 的限制。");
const ico = Buffer.alloc(22);
ico.writeUInt16LE(1, 2);
ico.writeUInt16LE(1, 4);
ico[6] = width % 256;
ico[7] = height % 256;
ico.writeUInt16LE(1, 10);
ico.writeUInt16LE(32, 12);
ico.writeUInt32LE(png.length, 14);
ico.writeUInt32LE(ico.length, 18);

await Promise.all([
  writeFile(new URL("index.html", dist), html),
  writeFile(new URL("app.js", dist), js),
  writeFile(new URL("icon.ico", icons), Buffer.concat([ico, png])),
  ...["desktop.js", "desktop.css"].map(name =>
    copyFile(new URL(name, import.meta.url), new URL(name, dist)))
]);
