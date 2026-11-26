# 《青春全垒打：棒球学院物语》iOS 构建与安装指南（v1.3.0 / Build 4）

本项目已完成 Capacitor iOS 原生工程生成、iPhone/iPad 横屏全屏与安全区适配、PWA 清单配置以及 GitHub Actions macOS 云端出包流水线，支持以下三种 iOS 使用与打包方式：

---

## 方案 A：免电脑即开即玩 — iPhone / iPad Safari「添加到主屏幕」（PWA 模式）

适合想直接在手机浏览器验证游玩体验、无需 Mac 或 `.ipa` 装机的场景。

1. 将 Web 生产包（`npm run build` 生成的 `dist/`）部署至任意 HTTPS 地址，或与电脑处于同一局域网运行 `npm run dev -- --host`（推荐生产构建走 HTTPS 以获得最佳全屏 PWA 体验）。
2. 在 iPhone / iPad 的 **Safari** 中打开游戏网址。
3. 点击底部或顶部的 **「共享」** 图标 → 选择 **「添加到主屏幕」** → 确认添加为 **「青春全垒打」**。
4. 从桌面图标启动即可进入全屏无地址栏模式（已配置 `public/manifest.webmanifest`、`apple-touch-icon.png` 及 `100dvh` / 安全区适配）。

---

## 方案 B：Windows 用户推荐 — GitHub Actions 云端打包免签名 `.ipa` + 自签装机

由于苹果限制，`.ipa` 必须在 macOS + Xcode 环境下编译。已在项目中预置云端构建工作流：`.github/workflows/ios-build.yml`（默认产出 `baseball-academy-v1.3.0-unsigned.ipa`）。

> **重要提示（仓库根目录说明）**：当前本地尚未初始化 Git 仓库。推送到 GitHub 时，建议**以 `baseball-academy/` 目录作为 Git 仓库根目录**推送（确保 `.github/workflows/ios-build.yml` 位于仓库根目录的 `.github/workflows/` 下，GitHub Actions 才会自动识别）。

### 1. 在 GitHub Actions 获取免签名 `.ipa`
1. 在 GitHub 新建仓库并推送 `baseball-academy/` 下的所有文件（含 `ios/`、`.github/`、`public/`、`src/`）。
2. 打开 GitHub 仓库 → **Actions** 标签页 → 选择 **iOS Build & IPA Package** → 点击 **Run workflow**，保持 `build_mode = unsigned`。
3. 在 `macos-14` 运行器上完成测试、构建、CocoaPods 安装与 Xcode 编译后（约数分钟），在页面底部 **Artifacts** 下载 `baseball-academy-ios-unsigned-ipa.zip`，解压得到 `baseball-academy-v1.3.0-unsigned.ipa`。

### 2. 在 Windows / Mac 上自签安装到 iPhone
使用以下任意常用工具即可用个人免费 Apple ID 将免签名 `.ipa` 安装到真机（免费账号签名有效期通常为 7 天，过期后工具可一键续签且**保留游戏本地存档**）：
- **Sideloadly**（Windows / macOS）：连接 iPhone，拖入 `.ipa`，登录 Apple ID 点击 Start 即可安装。
- **AltStore**（Windows / macOS）：安装 AltServer 后通过 AltStore App 导入 `.ipa` 并支持局域网自动续签。
- **爱思助手 / 轻松签**（Windows）：在工具箱 → IPA 签名中使用 Apple ID 签名后安装。
- 装机后如提示“未受信任的开发者”，前往 iPhone **设置 → 通用 → VPN 与设备管理** 信任对应 Apple ID 即可启动游戏。

---

## 方案 C：Apple Developer 正式签名（Ad-Hoc / TestFlight / App Store）及 Mac 本地编译

### 1. GitHub Actions 云端正式签名
在 GitHub 仓库的 **Settings → Secrets and variables → Actions** 配置以下 Secrets：

| 类型 | 名称 | 说明 |
| --- | --- | --- |
| Secret | `APPLE_P12_BASE64` | 苹果开发者分发/开发证书 `.p12` 的 Base64 编码字符串 |
| Secret | `APPLE_P12_PASSWORD` | 导出 `.p12` 证书时设置的密码 |
| Secret | `APPLE_PROVISIONING_PROFILE_BASE64` | 对应 Bundle ID（`com.aceacademy.baseball`）的 `.mobileprovision` 描述文件 Base64 |
| Secret | `APPLE_TEAM_ID` | Apple Developer Team ID（10 位字母数字） |
| Variable（可选） | `EXPORT_METHOD` | 导出方式，默认 `ad-hoc`，可选 `app-store` 或 `development` |

配置完成后，手动触发 **iOS Build & IPA Package** 并选择 `build_mode = signed`，即可产出已签名 `.ipa`（`baseball-academy-ios-signed-ipa`）。

### 2. 本地 Mac + Xcode 编译调试
```bash
npm install
npm run ios:sync
npx cap open ios
```
然后在 Xcode 中选择签名 Team 与真机 / 模拟器即可直接 `Run` 或 `Product → Archive`。

---

## 已内置的 iOS 原生与适配规格
- **Bundle ID**：`com.aceacademy.baseball`
- **应用显示名 / 版本**：`青春全垒打` / `1.3.0`（Build `4`）
- **最低系统版本**：iOS 13.0+（`TARGETED_DEVICE_FAMILY = 1,2`，支持 iPhone / iPad）
- **方向与全屏**：仅允许 `LandscapeLeft` / `LandscapeRight`，启用全屏与隐藏状态栏，并全量适配刘海/灵动岛及底部 Home 条安全区（`env(safe-area-inset-*)` + `100dvh` + `overscroll-behavior: none`）。
