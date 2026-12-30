<div align="center">

<a id="dsh-inline-media-viewer"></a>

# 🖼️ dsh-inline-media-viewer

**Inline image, video, and audio previews for DeepSeek Harness Web.**

<strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>

[![Version](https://img.shields.io/github/v/tag/Wisdoverse/dsh-inline-media-viewer-plugin?style=flat-square&amp;label=version)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-16a34a.svg?style=flat-square)](LICENSE)
[![Top language](https://img.shields.io/github/languages/top/Wisdoverse/dsh-inline-media-viewer-plugin?style=flat-square)](package.json)
[![ComfyUI optional](https://img.shields.io/badge/ComfyUI-optional-ff6f00?style=flat-square)](#configuration)

</div>

**🚀 Quick install**

```sh
dsh plugin --profile web add @wisdoverse/dsh-inline-media-viewer@1.0.20
```

Restart the Web profile after installation. See [compatibility and installation details](#installation).

[🚀 Installation](#installation) · [✨ Features](#features) · [⚙️ Configuration](#configuration) · [🐛 Feedback](https://github.com/Wisdoverse/dsh-inline-media-viewer-plugin/issues)

## Contents

- [Features](#features)
- [Supported media](#supported-media)
- [Installation](#installation)
- [Configuration](#configuration)
- [Security](#security)
- [Development](#development)
- [License](#license)

```text
https://…/view?filename=frame.png  →  <img>
exports/demo.mp4                   →  <video controls>
audio/sound.mp3                    →  <audio controls>
```

## Features

| Icon | Feature | Description |
| --- | --- | --- |
| 🖼️ | Inline rendering | Displays images, videos, and audio directly below the chat turn that mentions them. |
| 📁 | Workspace-safe reads | Resolves local paths with `realpath` and rejects traversal, out-of-workspace paths, and symlink escapes. |
| 🔌 | Optional ComfyUI proxy | Fetches recognized ComfyUI media URLs server-side from the configured origin, including for remote users and HTTPS pages. |
| 📏 | Bounded transfers | Limits each file or response to 48 MiB and remote requests to 20 seconds. |
| ⚙️ | User controls | Adjust automatic previews, the preview limit per turn, the maximum preview height, and the optional ComfyUI address. |

> [!NOTE]
> ComfyUI is not required. Workspace files and regular HTTP(S) media URLs work
> when ComfyUI is not installed or running; its proxy is activated only for
> recognized ComfyUI URLs.

## Supported media

| Type | Extensions |
| --- | --- |
| Images | `png`, `jpg`, `jpeg`, `webp`, `gif`, `avif`, `bmp`, `svg` |
| Video | `mp4`, `webm`, `mov`, `m4v`, `mkv`, `avi`, `ogv` |
| Audio | `mp3`, `wav`, `m4a`, `aac`, `ogg`, `oga`, `flac`, `opus` |

The browser must support the media codec to play its file.

## Installation

Version **1.0.20** requires DSH `>=0.1.7-rc.2`. A new DSH version can load the plugin without a matching plugin release.
Each time DSH loads the plugin, the host and client check the methods they need.
If a required method is missing, the affected component skips registration and logs the method name.
If the form lacks a write method, you can still preview media and read settings.

For Markdown links with spaces or parentheses in the path, enclose the path in angle brackets.
For example, `![Preview](</work/output/image (1).png>)` preserves the full filename.

We checked saved sessions in Chrome on DSH v0.3.0-rc.5 and [DSH v0.4.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.1).
We also checked new replies on DSH v0.4.0-rc.1, which requires Node.js `^24.22.3 || >=26.13.1`.
Method checks alone cannot detect changes in behavior. See the [DSH compatibility checks](#dsh-compatibility-checks).

### From npm

Install and activate the bundle in your Web profile:

```bash
dsh plugin --profile web add @wisdoverse/dsh-inline-media-viewer@1.0.20
```

Restart the Web profile after installation.

### From source

1. Clone the plugin into a location available to your Web profile:

   ```bash
   git clone https://github.com/Wisdoverse/dsh-inline-media-viewer-plugin.git \
     /path/to/local-plugins/dsh-inline-media-viewer
   ```

2. Add the bundle to `profiles/web/package.json`:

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

3. Rebuild or restart the Web profile.

The plugin mounts its host API routes, client projection, and settings section
through [`cordis.patch.yml`](cordis.patch.yml).

## Configuration

Open **Settings → 媒体预览 / Media preview**.

Preview labels and settings follow the DSH language. You can switch between English and Chinese without reloading the page.

| Setting | Default | Allowed values |
| --- | --- | --- |
| Automatic previews | On | On / off |
| Preview limit per turn | `12` | `1`–`30` |
| Maximum preview height | `380 px` | `160`–`1200 px` |
| ComfyUI address (optional) | Empty | `http(s)://host[:port]` |

Use the **−** and **+** buttons to adjust a number by one.
If you type a value, press **Enter** or leave the field to save it.
If the ComfyUI address is invalid, DSH keeps the previous address.

Settings are stored in the active DSH profile configuration. DSH imports the
previous `inline-media` section from `settings.yaml` when upgrading. The client
follows the DSH settings form's `writable` flag. DSH controls settings
authorization. Authenticated browser owners can persist these four non-secret
settings through trusted remote connections.

### ComfyUI origin

- Skip this setting entirely if you do not use ComfyUI.
- Leave the field empty to use `http://127.0.0.1:8188`.
- Accepted forms are `http://host[:port]`, `https://host[:port]`, and bare
  `host[:port]` (`http` is assumed).
- The default port is `8188` for HTTP and `443` for HTTPS.
- Credentials, paths, query strings, and fragments are rejected.
- The origin must be reachable from the DSH host process. For a containerized
  host, use the address visible from inside the container.

Local aliases (`127.0.0.1:8188` and `localhost:8188`) and the configured origin
are recognized as ComfyUI sources. A non-empty invalid address fails explicitly
instead of silently falling back to another target.

## Security

The plugin is designed as a local trust helper, not a general-purpose file or
network proxy:

- Local reads are confined to the active session's workspace and known media
  extensions.
- Remote reads can target only the configured ComfyUI origin; redirects are
  refused.
- Local files and remote responses are capped at 48 MiB.
- DSH controls settings authorization. Authenticated browser owners can persist
  settings through trusted remote connections.
- The browser receives media as `data:` URLs rather than filesystem paths.

See [SECURITY.md](SECURITY.md) for the complete trust model and known
limitations.

## Development

### Commands

| Command | Purpose |
| --- | --- |
| `node test.mjs` | Run the dependency-free unit tests directly. |
| `node test.mjs --host` | Run the host registration check after installing peer dependencies. |
| `npm test` | Run the same unit test suite through npm. |
| `npm run lint` | Check the syntax of the plugin and its tests. |
| `npm run test:dsh` | Install the package in a temporary Web profile and check a preview in Chrome. |

### DSH compatibility checks

[GitHub Actions](https://github.com/Wisdoverse/dsh-inline-media-viewer-plugin/actions/workflows/compatibility.yml) checks DSH `latest` on pull requests, on pushes to `main`, and before publication.
Every Monday at 03:17 UTC, GitHub Actions checks both `latest` and `next`.
To check a specific release, select **Run workflow** and enter the DSH version.

For a local check, use Chrome and a Node.js version that supports the selected DSH release.
Replace `latest` with a version to test that release.

```sh
npm install --ignore-scripts --package-lock=false --no-save @deepseek-ai/dsh@latest pnpm@11.28.5 playwright-core@1.62.1
npm run test:host
npm run test:dsh
```

The test uses a local model stub. It checks the settings response and decodes an image in a saved session.

### Project structure

| Path | Responsibility |
| --- | --- |
| `index.js` | Host API routes, ComfyUI proxy, and settings registration. |
| `lib.js` | Dependency-free helpers, including session directory resolution. |
| `client/client.js` | Turn projection, media renderer, and settings UI. |
| `cordis.patch.yml` | Bundle mounting and integration points. |
| `test.mjs` | Helper and client checks, plus optional host checks. |
| `test-dsh.mjs` | DSH Web installation and browser checks. |

The running Web profile serves a bundled copy. Rebuild or restart it after
changing the source files.

## License

Released under the [MIT License](LICENSE).
