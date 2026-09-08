# 运算练习 PWA V1.2.2

V1.2.2 是针对华为/安卓手机 PDF 打开、下载兼容性的修正版。

## 本次修正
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
