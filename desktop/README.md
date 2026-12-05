# MathPractice Desktop V1.0.0

Windows 10/11 x64 便携版，基于网页版 V1.3.0。GitHub Actions 的 Windows 构建生成单个应用文件 `MathPractice.exe`。程序通过 Tauri 2 将 HTML、CSS 和 JavaScript 嵌入 EXE，应用运行时无需本地服务器、互联网、安装程序或管理员权限。

## 在 Windows 上使用

1. 在仓库的 **Actions → MathPractice Desktop Windows** 中打开对应分支的运行记录，下载 `MathPractice-Desktop-V1.0.0-Windows-x64`。GitHub 用 ZIP 传输构建产物，取出其中的 `MathPractice.exe` 后即可单独复制和运行。
2. 双击 `MathPractice.exe`。电脑须已安装 Microsoft Edge WebView2 Evergreen Runtime。缺少时程序会显示中文提示，可使用微软的 x64 独立安装程序为离线电脑补装。应用 EXE 使用系统 WebView2，不包含约 180 MB 的固定运行时。
3. 选择题型和占比、数值范围、每套题数、套数及答案页选项。每套可选 20 道或其他预设，选择“自定义”可输入 1–100 道。点击“生成试题”可查看试卷及独立答案页。
4. 点击“生成 PDF”再选择“预览 PDF”或“另存为 PDF”。内置预览使用写入 PDF 的同一组页面图像。“另存为 PDF”在 Windows 保存对话框中选择目录和文件名。微信分享可将已保存的 PDF 作为文件发送。
5. 点击“系统打印”，在打印对话框选择 A4、纵向和实际大小。打印内容是当前试卷，以及已勾选生成的答案页。
6. 应用在当前 Windows 用户的 WebView2 数据目录保留设置和上一次成功生成的试卷。移动 EXE 后，同一账户继续使用原有状态。保存的 PDF 存放在所选目录。

[Microsoft Edge WebView2 Runtime 官方下载](https://developer.microsoft.com/microsoft-edge/webview2/)

构建产物未签名。可将 Actions 运行摘要中的 SHA256 与以下 PowerShell 命令的结果对照。

```powershell
Get-FileHash .\MathPractice.exe -Algorithm SHA256
```

## 开发与构建

构建需要 Node.js 24、Rust stable、`x86_64-pc-windows-msvc`、Windows SDK 和 Visual Studio C++ 构建工具。运行便携版只需要 Windows 和系统 WebView2。

```powershell
cd desktop
rustup target add x86_64-pc-windows-msvc
npm ci
$env:CARGO_TARGET_X86_64_PC_WINDOWS_MSVC_RUSTFLAGS = '-C target-feature=+crt-static'
npm run build:windows -- -- --locked
```

产物位于 `desktop/src-tauri/target/x86_64-pc-windows-msvc/release/MathPractice.exe`。`prepare.mjs` 生成桌面资源和图标，并复用仓库根目录的 V1.3.0 出题、排版和 PDF 代码。更新网页版时，如果桌面适配所用的页面结构发生变化，构建会提示更新适配脚本。

## 测试与验收

| 层级 | 验证范围 |
| --- | --- |
| Chromium 前端对照 | 用相同随机数种子逐题比对七种题型的题目和答案，检查预设及自定义题量、恢复、PDF 预览、A4 页面尺寸及发送给原生保存命令的数据 |
| GitHub Actions Windows 构建 | 检查 MSVC x64 EXE 导入表、`asInvoker` 权限级别、单文件分发目录、大小和 SHA256 |
| GitHub Actions Windows 运行测试 | 将 EXE 移到只含单个文件的目录并启动，在阻止外部 DNS 的 WebView2 中验证内嵌资源、出题、答案、原生 PDF 保存、预览、A4 打印布局、关闭和跨进程恢复 |
| Windows 10/11 真机验收 | 使用普通账户并断开网络，双击运行移动后的 EXE，完成一次实际打印或 Microsoft Print to PDF，确认关闭无异常以及缺少 WebView2 时的提示 |

原生运行测试结果以对应的 Actions 日志为准。自动测试通过 WebView2 生成打印版 PDF 来验证 A4 排版，实体打印机、Windows 普通账户和拔网线的行为需在真机确认。
