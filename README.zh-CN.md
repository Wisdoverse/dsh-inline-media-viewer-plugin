<div align="center">

<a id="dsh-inline-media-viewer"></a>

# 🖼️ dsh-inline-media-viewer

**为 DeepSeek Harness Web 提供内联图像、视频和音频预览。**

<a href="README.md">English</a> · <strong>简体中文</strong>

[![版本](https://img.shields.io/github/v/tag/Wisdoverse/dsh-inline-media-viewer-plugin?style=flat-square&amp;label=version)](CHANGELOG.md)
[![许可证](https://img.shields.io/badge/license-MIT-16a34a.svg?style=flat-square)](LICENSE)
[![主要语言](https://img.shields.io/github/languages/top/Wisdoverse/dsh-inline-media-viewer-plugin?style=flat-square)](package.json)
[![可选 ComfyUI](https://img.shields.io/badge/ComfyUI-optional-ff6f00?style=flat-square)](#配置)

</div>

**🚀 快速安装**

```sh
dsh plugin --profile web add @wisdoverse/dsh-inline-media-viewer@1.0.20
```

安装后请重启 Web profile。请查看[兼容性和安装详情](#安装)。

[🚀 安装](#安装) · [✨ 功能](#功能特性) · [⚙️ 配置](#配置) · [🐛 反馈](https://github.com/Wisdoverse/dsh-inline-media-viewer-plugin/issues)

## 目录

- [功能特性](#功能特性)
- [支持的媒体格式](#支持的媒体格式)
- [安装](#安装)
- [配置](#配置)
- [安全设计](#安全设计)
- [开发](#开发)
- [许可证](#许可证)

```text
https://…/view?filename=frame.png  →  <img>
exports/demo.mp4                   →  <video controls>
audio/sound.mp3                    →  <audio controls>
```

## 功能特性

| 图标 | 功能 | 说明 |
| --- | --- | --- |
| 🖼️ | 内联渲染 | 在提及媒体的聊天消息下方直接显示图像、视频和音频。 |
| 📁 | 工作区安全读取 | 使用 `realpath` 解析本地路径，并拒绝目录穿越、工作区外路径和符号链接逃逸。 |
| 🔌 | 可选 ComfyUI 代理 | 由服务端从配置的源站获取识别到的 ComfyUI 媒体 URL，使远程用户和 HTTPS 页面也能正常查看。 |
| 📏 | 资源限制 | 每个文件或响应最大 48 MiB，远程请求最长 20 秒。 |
| ⚙️ | 用户控制 | 可调整自动预览、每轮预览上限、预览最大高度和可选的 ComfyUI 地址。 |

> [!NOTE]
> ComfyUI 不是必需依赖。即使没有安装或运行 ComfyUI，工作区文件和普通 HTTP(S)
> 媒体 URL 仍可正常使用；只有识别为 ComfyUI 的 URL 才会启用代理。

## 支持的媒体格式

| 类型 | 扩展名 |
| --- | --- |
| 图像 | `png`、`jpg`、`jpeg`、`webp`、`gif`、`avif`、`bmp`、`svg` |
| 视频 | `mp4`、`webm`、`mov`、`m4v`、`mkv`、`avi`、`ogv` |
| 音频 | `mp3`、`wav`、`m4a`、`aac`、`ogg`、`oga`、`flac`、`opus` |

浏览器必须支持文件的媒体编码，才能播放该文件。

## 安装

版本 **1.0.20** 要求 DSH `>=0.1.7-rc.2`。升级 DSH 后，只要接口兼容，就可以继续使用当前插件。
每次加载插件时，宿主端和客户端都会检查所需的方法。
如果缺少必需的方法，受影响的一端会跳过注册，并在日志中提示缺少的方法名。
如果表单缺少写入方法，仍可预览媒体和查看设置。

如果 Markdown 链接中的路径含有空格或括号，请用尖括号包住路径。
例如，`![预览](</work/output/图片 (1).png>)` 会保留完整文件名。

我们在 DSH v0.3.0-rc.5 和 [DSH v0.4.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.1) 上用 Chrome 检查了历史会话。
我们还在 DSH v0.4.0-rc.1 上检查了新回复。此版本要求 Node.js `^24.22.3 || >=26.13.1`。
仅检查方法是否存在无法发现行为变化。请参阅 [DSH 兼容性检查](#dsh-兼容性检查)。

### 通过 npm 安装

在 Web profile 中安装并启用 Bundle：

```bash
dsh plugin --profile web add @wisdoverse/dsh-inline-media-viewer@1.0.20
```

安装后重启 Web profile。

### 从源码安装

1. 将插件克隆到 Web profile 可以访问的位置：

   ```bash
   git clone https://github.com/Wisdoverse/dsh-inline-media-viewer-plugin.git \
     /path/to/local-plugins/dsh-inline-media-viewer
   ```

2. 将插件添加到 `profiles/web/package.json`：

   ```jsonc
   {
     "dependencies": {
       "@wisdoverse/dsh-inline-media-viewer": "link:/path/to/local-plugins/dsh-inline-media-viewer"
     },
     "dsh": {
       "profile": {
         "bundles": ["…", "@wisdoverse/dsh-inline-media-viewer"]
       }
     }
   }
   ```

3. 重新构建或重启 Web profile。

插件通过 [`cordis.patch.yml`](cordis.patch.yml) 挂载宿主 API 路由、客户端投影和设置区域。

## 配置

打开 **设置 → 媒体预览 / Media preview**。

预览文案和设置跟随 DSH 的界面语言。切换中英文时无需刷新页面。

| 设置项 | 默认值 | 可选范围 |
| --- | --- | --- |
| 自动预览 | 开启 | 开启 / 关闭 |
| 每轮预览上限 | `12` | `1`–`30` |
| 预览最大高度 | `380 px` | `160`–`1200 px` |
| ComfyUI 地址（可选） | 留空 | `http(s)://host[:port]` |

点击 **−** 或 **+** 按钮，每次将数值减 1 或加 1。
如果直接输入数值或地址，按 **Enter** 或移开焦点即可保存。
如果 ComfyUI 地址无效，DSH 会保留原地址。

设置值保存在当前 DSH profile 配置中。升级时，DSH 会导入旧 `settings.yaml` 中的 `inline-media` 设置。客户端遵循 DSH 设置表单的 `writable` 标记。DSH 负责设置授权。通过可信远程连接的已认证浏览器所有者可以保存这四项非机密设置。

### ComfyUI 源站

- 不使用 ComfyUI 时无需配置此项。
- 留空时使用 `http://127.0.0.1:8188`。
- 支持 `http://host[:port]`、`https://host[:port]` 和不带协议的
  `host[:port]`（默认使用 `http`）。
- HTTP 的默认端口为 `8188`，HTTPS 的默认端口为 `443`。
- 不允许包含凭据、路径、查询字符串或片段。
- 该地址必须能从 DSH 宿主进程访问。如果宿主运行在容器中，请填写容器内部可见的地址。

本地别名（`127.0.0.1:8188` 和 `localhost:8188`）以及配置的源站都会被识别为
ComfyUI 来源。非空的无效地址会明确报错，而不会静默回退到其他目标。

## 安全设计

本插件是本地信任辅助工具，不是通用的文件或网络代理：

- 本地读取仅限当前会话的工作区和已知媒体扩展名。
- 远程读取只能访问配置的 ComfyUI 源站，并拒绝重定向。
- 本地文件和远程响应均限制为最大 48 MiB。
- DSH 负责设置授权。通过可信远程连接的已认证浏览器所有者可以保存设置。
- 浏览器接收的是 `data:` URL，而不是文件系统路径。

完整的信任模型和已知限制请参阅 [SECURITY.md](SECURITY.md)。

## 开发

### 常用命令

| 命令 | 用途 |
| --- | --- |
| `node test.mjs` | 直接运行无依赖的单元测试。 |
| `node test.mjs --host` | 安装 peer 依赖后运行宿主注册检查。 |
| `npm test` | 通过 npm 运行同一套单元测试。 |
| `npm run lint` | 检查插件和测试文件的语法。 |
| `npm run test:dsh` | 在临时 Web 配置中安装插件，并用 Chrome 检查预览。 |

### DSH 兼容性检查

[GitHub Actions](https://github.com/Wisdoverse/dsh-inline-media-viewer-plugin/actions/workflows/compatibility.yml) 在提交拉取请求、推送到 `main` 和发布前检查 DSH 的 `latest` 版本。
GitHub Actions 每周一 03:17 UTC（东八区 11:17）检查 `latest` 和 `next` 两个版本。
如需检查指定版本，请选择 **Run workflow** 并输入 DSH 版本号。

在本地检查时，请使用 Chrome 和目标 DSH 版本支持的 Node.js。
如需测试指定版本，请将 `latest` 替换为版本号。

```sh
npm install --ignore-scripts --package-lock=false --no-save @deepseek-ai/dsh@latest pnpm@11.28.5 playwright-core@1.62.1
npm run test:host
npm run test:dsh
```

测试使用本地服务模拟模型回复，检查设置接口的响应，并在历史会话中解码图片。

### 项目结构

| 路径 | 职责 |
| --- | --- |
| `index.js` | 宿主 API 路由、ComfyUI 代理和设置注册。 |
| `lib.js` | 无依赖的辅助函数，包括会话目录解析。 |
| `client/client.js` | 消息投影、媒体渲染器和设置界面。 |
| `cordis.patch.yml` | Bundle 挂载和集成点。 |
| `test.mjs` | 辅助函数和客户端检查，以及可选的宿主检查。 |
| `test-dsh.mjs` | DSH Web 安装和浏览器检查。 |

运行中的 Web profile 使用构建后的副本。修改源文件后，请重新构建或重启 Web profile。

## 许可证

本项目采用 [MIT 许可证](LICENSE)。
