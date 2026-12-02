# My Switcher Browser Extension

<p align="center">
  🌐 <a href="#en-us">English</a> · <a href="#zh-cn">简体中文</a>
</p>

<p align="center">
  ⚡ Compact popup · 🧠 Google AI apps · 🌍 Chrome + Firefox · 📦 Backup import/export
</p>

> 🚀 One shared React/Vite popup codebase for Chrome MV3 and Firefox WebExtension builds.

<p align="center">
  <img src="docs/images/popup-snapshot.png" alt="My Switcher popup snapshot" width="440" />
</p>
<p align="center">
  <sub>Popup snapshot · 插件弹窗快照</sub>
</p>

```mermaid
flowchart LR
  UI["🎛️ Shared popup UI"] --> Chrome["🟦 Chrome MV3"]
  UI --> Firefox["🟧 Firefox WebExtension"]
  UI --> Storage["💾 Sync storage"]
  UI --> Backup["📦 JSON import/export"]
```

<a id="en-us"></a>

## 🇺🇸 English

### ✨ Overview

My Switcher is a cross-browser extension for opening Google AI tools and common Google services with the right account slot. The popup is intentionally compact, so the main actions, built-in apps, and custom apps stay easy to scan without wasting vertical space.

### 🧩 Key Features

| Feature | Description |
| --- | --- |
| 🧭 Account-aware launch | Opens supported Google apps with the selected `authuser` account slot. |
| 🪄 Compact UI | Uses a dense popup grid and lightweight controls to reduce scrolling. |
| ➕ Custom apps | Lets users add and remove their own app shortcuts. |
| 📦 Backup import/export | Exports custom apps to JSON and validates imported files before saving. |
| 🌗 Theme toggle | Supports light and dark theme switching in the popup. |
| 🔁 Storage fallback | Uses extension sync storage first and falls back to local preview storage when needed. |

### 🌍 Browser Targets

| Browser | Manifest | Build Output | Package Output |
| --- | --- | --- | --- |
| 🟦 Chrome | `extension/manifest.json` | `dist/chrome/` | `artifacts/my-switcher-chrome.zip` |
| 🟧 Firefox | `extension/manifest.firefox.json` | `dist/firefox/` | `artifacts/my-switcher-firefox.xpi` |

Shared runtime behavior is handled by `src/lib/webextension.ts`, which normalizes `chrome.*` and `browser.*` access for popup storage and tab creation.

### 🗂️ Project Structure

- `popup.html`: popup entry consumed by Vite.
- `src/App.tsx`: popup UI and interaction logic.
- `src/index.css`: compact layout tokens, theming, and popup styling.
- `src/lib/custom-app-backup.ts`: backup export and validated import parsing.
- `src/lib/popup-state.ts`: sync storage and local fallback state handling.
- `scripts/build-extension.mjs`: target-aware build entry.
- `scripts/package-extension.mjs`: target-aware packager.

### 🚀 Local Preview

1. Install dependencies:
   `npm install`
2. Start the popup preview:
   `npm run dev`

The dev server uses local storage when it is not running inside an extension runtime.

### 🏗️ Build Commands

Default build:

```bash
npm run build
```

Explicit Chrome build:

```bash
npm run build:chrome
```

Explicit Firefox build:

```bash
npm run build:firefox
```

### 📦 Package Commands

Chrome package:

```bash
npm run package:chrome
```

Firefox package:

```bash
npm run package:firefox
```

If the default Firefox artifact is locked by the browser, the packager falls back to a timestamped filename in `artifacts/`.

### 🧪 Load Unpacked Builds

- 🟦 Chrome:
  Open `chrome://extensions`, enable Developer Mode, choose "Load unpacked", and select `dist/chrome/`.
- 🟧 Firefox:
  Open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on", and select `dist/firefox/manifest.json`.

### 🏪 Publishing Notes

- 🟦 Chrome Web Store:
  Keep permissions minimal. The current Chrome manifest only requests `storage`.
- 🟧 Firefox AMO:
  Update `browser_specific_settings.gecko.id` in `extension/manifest.firefox.json` before publishing.

### 🚀 Automated Releases

Every push to `main`, which includes every merged pull request, runs `.github/workflows/release.yml`:

1. If `v<version>` from `extension/manifest.json` is already released, the patch version is bumped (for example `1.0.7` → `1.0.8`) in both manifests, `package.json` and `package-lock.json`, and committed to `main` as `chore(release): v<version>`.
2. The extension is type-checked and packaged for Chrome and Firefox.
3. A GitHub release `v<version>` is published with both packages, marked as the latest release, with notes generated from the merged pull requests.

To release a minor or major version instead, set it in your pull request with `node scripts/set-version.mjs 1.1.0`; the workflow publishes that version as-is. The workflow can also be started by hand from the Actions tab ("Run workflow").

### 🔧 Compatibility Notes

- `src/lib/popup-state.ts` prefers extension sync storage and falls back to `localStorage` in preview mode or when extension storage cannot be read. A page always reads and writes the same store; a failed write is reported instead of being redirected elsewhere.
- Custom apps are split across `customApps_<n>` sync items (with `customAppsChunkCount`) to stay under the 8 KB per-item `storage.sync` quota. Lists saved by older versions under a single `customApps` item are still read and are migrated on the next save.
- Import accepts either the structured My Switcher backup payload or a raw custom app array, but rejects malformed entries and unsupported schema versions.

---

<a id="zh-cn"></a>

## 🇨🇳 简体中文

### ✨ 项目概述

My Switcher 是一个面向 Chrome 与 Firefox 的跨浏览器插件，用于按账号槽位快速打开 Google AI 工具和常用 Google 服务。弹窗界面采用紧凑布局，保证常用操作、内置应用和自定义应用都能更高效地浏览。

### 🧩 核心能力

| 功能 | 说明 |
| --- | --- |
| 🧭 按账号打开应用 | 为支持的 Google 应用自动带上当前选择的 `authuser` 账号参数。 |
| 🪄 紧凑型 UI | 使用高密度网格和轻量操作区，尽量减少滚动。 |
| ➕ 自定义应用 | 支持新增、删除自定义快捷入口。 |
| 📦 备份导入导出 | 可将自定义应用导出为 JSON，并在导入前执行格式校验。 |
| 🌗 主题切换 | 支持弹窗内的明暗主题切换。 |
| 🔁 存储降级 | 优先使用扩展同步存储，必要时回退到本地预览存储。 |

### 🌍 浏览器目标

| 浏览器 | Manifest | 构建目录 | 打包产物 |
| --- | --- | --- | --- |
| 🟦 Chrome | `extension/manifest.json` | `dist/chrome/` | `artifacts/my-switcher-chrome.zip` |
| 🟧 Firefox | `extension/manifest.firefox.json` | `dist/firefox/` | `artifacts/my-switcher-firefox.xpi` |

共享运行时适配层位于 `src/lib/webextension.ts`，用于统一 `chrome.*` 与 `browser.*` 在存储和标签页创建上的调用差异。

### 🗂️ 项目结构

- `popup.html`: Vite 弹窗入口。
- `src/App.tsx`: 弹窗界面与交互逻辑。
- `src/index.css`: 紧凑布局变量、主题和样式定义。
- `src/lib/custom-app-backup.ts`: 备份导出与导入校验逻辑。
- `src/lib/popup-state.ts`: 同步存储与本地降级状态处理。
- `scripts/build-extension.mjs`: 面向多目标的构建入口。
- `scripts/package-extension.mjs`: 面向多目标的打包脚本。

### 🚀 本地预览

1. 安装依赖：
   `npm install`
2. 启动弹窗预览：
   `npm run dev`

当运行环境不是浏览器扩展时，开发预览会自动使用本地存储。

### 🏗️ 构建命令

默认构建：

```bash
npm run build
```

显式构建 Chrome：

```bash
npm run build:chrome
```

显式构建 Firefox：

```bash
npm run build:firefox
```

### 📦 打包命令

打包 Chrome：

```bash
npm run package:chrome
```

打包 Firefox：

```bash
npm run package:firefox
```

如果默认的 Firefox 产物文件被浏览器占用，打包脚本会自动回退为带时间戳的文件名并输出到 `artifacts/`。

### 🧪 加载未打包版本

- 🟦 Chrome：
  打开 `chrome://extensions`，启用开发者模式，点击 "Load unpacked"，选择 `dist/chrome/`。
- 🟧 Firefox：
  打开 `about:debugging#/runtime/this-firefox`，点击 "Load Temporary Add-on"，选择 `dist/firefox/manifest.json`。

### 🏪 发布说明

- 🟦 Chrome Web Store：
  建议保持最小权限集，当前 Chrome manifest 仅申请了 `storage`。
- 🟧 Firefox AMO：
  发布前请先更新 `extension/manifest.firefox.json` 中的 `browser_specific_settings.gecko.id`。

### 🚀 自动发布

每次推送到 `main`（包括每个合并的 Pull Request）都会运行 `.github/workflows/release.yml`：

1. 如果 `extension/manifest.json` 中的版本 `v<版本号>` 已经发布过，会自动把补丁版本号加一（例如 `1.0.7` → `1.0.8`），同步写入两个 manifest、`package.json` 和 `package-lock.json`，并以 `chore(release): v<版本号>` 提交到 `main`。
2. 进行类型检查，并打包 Chrome 和 Firefox 版本。
3. 发布 GitHub Release `v<版本号>`，附带两个安装包，标记为最新版本（Latest），发布说明根据合并的 Pull Request 自动生成。

如需发布次版本或主版本，在 Pull Request 中运行 `node scripts/set-version.mjs 1.1.0` 设置版本号即可，工作流会直接发布该版本。也可以在 Actions 页面手动点击 "Run workflow" 触发。

### 🔧 兼容性说明

- `src/lib/popup-state.ts` 会优先使用扩展同步存储，在预览环境或无法读取扩展存储时回退到 `localStorage`。同一页面的读写始终使用同一个存储；写入失败会直接提示，而不会被悄悄写到别处。
- 自定义应用会拆分保存在多个 `customApps_<n>` 同步条目中（配合 `customAppsChunkCount`），以避开 `storage.sync` 单条 8 KB 的配额。旧版本保存在单个 `customApps` 条目中的数据仍可读取，并会在下次保存时迁移。
- 导入功能既支持 My Switcher 的结构化备份，也支持原始自定义应用数组，但会拒绝非法条目和不支持的 schema 版本。
