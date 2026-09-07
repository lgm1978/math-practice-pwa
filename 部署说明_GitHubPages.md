# 运算练习 PWA V1.1 —— GitHub Pages 部署说明

这是“可直接上传到 GitHub Pages”的版本。

## 一、建议仓库名
建议新建一个公开仓库，例如：

`math-practice-pwa`

这样最终网址通常类似：

`https://你的GitHub用户名.github.io/math-practice-pwa/`

## 二、最简单的网页上传方法

1. 登录 GitHub。
2. 右上角 `+` → `New repository`。
3. Repository name 填：`math-practice-pwa`
4. 选择 `Public`。
5. 点击 `Create repository`。
6. 进入新仓库后，选择 `Add file` → `Upload files`。
7. 把本压缩包解压后，**将里面的文件本身全部拖进去**，不要再套一层文件夹。
8. 页面底部点击 `Commit changes`。

仓库根目录应该直接看到：

- index.html
- app.js
- service-worker.js
- manifest.json
- icon-192.png
- icon-512.png
- 404.html
- .nojekyll

## 三、开启 GitHub Pages

1. 仓库页面 → `Settings`
2. 左侧 → `Pages`
3. `Build and deployment`
4. Source 选择：`Deploy from a branch`
5. Branch 选择：`main`
6. Folder 选择：`/(root)`
7. 点击 `Save`

稍等一会儿，GitHub Pages 会显示网站地址。

## 四、手机安装

### iPhone / iPad
1. 用 Safari 打开 GitHub Pages 网站
2. 点击“分享”
3. 选择“添加到主屏幕”
4. 桌面上会出现“运算练习”

### Android / 华为
1. 用 Chrome / Edge / 华为浏览器打开网站
2. 菜单 → “添加到主屏幕”或“安装应用”

## 五、打印
电脑端：点击“打印 / 保存为 PDF”，选择 A4 和 100% / 实际大小。

手机端：如果网页按钮无反应，优先使用系统浏览器自己的“打印 / 保存为 PDF”入口。
QQ 浏览器移动版对网页打印支持可能不稳定。

## 六、以后升级
以后有 V1.2 / V1.3 时，只要把新文件重新上传并覆盖旧文件即可。
GitHub Pages 会自动重新发布。
