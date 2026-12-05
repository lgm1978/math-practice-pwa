# 运算练习 PWA V1.3.0

- **余数除法**。例如 `17÷5 = ___ 余 ___`，答案是商 3、余数 2。
- **小数加减**。使用一位小数，支持计算结果和填入缺失的运算数。
- **混合运算**。包含先乘后加减和带括号的三数运算，例如 `7+2×3` 与 `(7+2)×3`。

新增题型默认关闭，可与原有整数加、减、乘、整除组合出题。占比用于随机抽取题型，设置为 0% 时跳过该题型。勾选“同一套题不重复”后，如果当前条件下未能生成足量试题，页面会提示调整设置，并保留上一套试卷。

“数值范围”限制题目中的运算数和结果。试卷页脚列出各题型的数量，括号中的数字表示需要填运算数的题数。所有题型均支持答案页、A4 打印和 PDF 导出。

## 运行

可以直接用浏览器打开 `index.html`。如需测试 PWA 离线和同站点 PDF 链接，在项目目录下运行 `py -m http.server 3000`（Windows）或 `python3 -m http.server 3000`，然后打开 <http://localhost:3000/>。部署时使用 HTTPS。

## 手机 PDF 兼容性
- 不再优先把 `blob:https://...` 当作“打开/下载 PDF”的地址
- 生成 PDF 后，程序优先把 PDF 暂存在浏览器 Cache Storage
- “打开 / 预览 PDF”和“下载 PDF”优先使用同站点 HTTPS 临时地址：
  `https://lgm1978.github.io/math-practice-pwa/generated-pdf/...pdf`
- Service Worker 会在本机浏览器内返回这个 PDF，因此无需上传 PDF 到 GitHub
- 若当前环境无法使用 Service Worker，才退回 blob URL
- 检测到微信内置浏览器时，会提示“在浏览器打开”
- “分享 PDF”仍直接使用 Web Share API；支持时可选择微信等应用

## 重要说明
`generated-pdf/...pdf` 仍然只是“当前手机/当前浏览器本地缓存中的临时 PDF”，不是公开上传到 GitHub 的永久文件链接。  
所以它更适合预览、下载和系统分享，不适合把 URL 复制给别人。

正式网址：
`https://lgm1978.github.io/math-practice-pwa/`
