window.__ModuleLoader__.load({
  id: "@wisdoverse/dsh-inline-media-viewer",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const React = require("react");
    const { createElement: h, useEffect, useMemo, useState } = React;
    const CHANNEL = "/api";
    const ENDPOINT = "inline-media.read";
    const DISPLAY_CAP = 12;
    const SETTINGS_NAMESPACE = "inline-media";
    // Empty config = the host-side built-in default
    // (http://127.0.0.1:8188, ComfyUI's standard local address).
    const COMFY_DEFAULT_URL = "";
    const DEFAULT_SETTINGS = Object.freeze({ autoRender: true, displayCap: DISPLAY_CAP, imageMaxPx: 380, comfyUrl: COMFY_DEFAULT_URL });
    let settingsForm = null;
    let remoteSettingsRequest = null;

    function clampInt(raw, min, max, fallback) {
      const n = Number.parseInt(String(raw), 10);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    }

    function readSettings(remoteSettings) {
      const value = settingsForm && settingsForm.getSnapshot().value || remoteSettings;
      if (!value || typeof value !== "object") return DEFAULT_SETTINGS;
      return {
        autoRender: value.autoRender !== false,
        displayCap: clampInt(value.displayCap, 1, 30, DEFAULT_SETTINGS.displayCap),
        imageMaxPx: clampInt(value.imageMaxPx, 160, 1200, DEFAULT_SETTINGS.imageMaxPx),
        comfyUrl: typeof value.comfyUrl === "string" && value.comfyUrl.trim() !== ""
          ? value.comfyUrl.trim().slice(0, 512)
          : DEFAULT_SETTINGS.comfyUrl,
      };
    }

    function fetchRemoteSettings(connection) {
      if (remoteSettingsRequest === null) {
        remoteSettingsRequest = connection.rpc.call(CHANNEL, "inline-media.settings", {}).then((result) => {
          if (result.ok) return result.value;
          remoteSettingsRequest = null;
          return null;
        }).catch(() => {
          remoteSettingsRequest = null;
          return null;
        });
      }
      return remoteSettingsRequest;
    }
    const MEDIA_EXTENSIONS = new Set([
      "png", "jpg", "jpeg", "webp", "gif", "avif", "bmp", "svg",
      "mp4", "webm", "mov", "m4v", "mkv", "avi", "ogv",
      "mp3", "wav", "m4a", "aac", "ogg", "oga", "flac", "opus",
    ]);
    const VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov", "m4v", "mkv", "avi", "ogv"]);
    const AUDIO_EXTENSIONS = new Set(["mp3", "wav", "m4a", "aac", "ogg", "oga", "flac", "opus"]);
    const COMFY_HOSTS = new Set(["127.0.0.1", "localhost"]);
    const COMFY_PORTS = new Set(["8188"]);

    function extensionOf(source) {
      try {
        const url = new URL(source);
        const filename = url.searchParams.get("filename");
        const target = filename || url.pathname;
        const dot = target.lastIndexOf(".");
        return dot < 0 ? "" : target.slice(dot + 1).toLowerCase();
      } catch (_error) {
        const target = source.split(/[?#]/, 1)[0];
        const dot = target.lastIndexOf(".");
        return dot < 0 ? "" : target.slice(dot + 1).toLowerCase();
      }
    }

    function mediaKind(source) {
      const ext = extensionOf(source);
      if (!MEDIA_EXTENSIONS.has(ext)) return null;
      if (VIDEO_EXTENSIONS.has(ext)) return "video";
      if (AUDIO_EXTENSIONS.has(ext)) return "audio";
      return "image";
    }

    function cleanCandidate(value) {
      return value
        .trim()
        .replace(/^[`'"(<\[]+/, "")
        .replace(/[`'">)\],;:.!?]+$/, "");
    }

    function extractCandidates(text) {
      const found = [];
      const seen = new Set();
      let directory = "";
      const ext = Array.from(MEDIA_EXTENSIONS).join("|");
      const directories = new Set(Array.from(text.matchAll(
        /[`'"]((?:\/|\.\.?\/|[\w.-]+\/)[^`'"\n]*[\/\\])[`'"]/g,
      ), (match) => cleanCandidate(match[1])));
      const soleDirectory = directories.size === 1 ? directories.values().next().value : "";
      const addExact = (source) => {
        const kind = mediaKind(source);
        if (!kind || seen.has(source)) return;
        seen.add(source);
        found.push({ source, kind });
      };
      const add = (raw) => addExact(cleanCandidate(raw));

      let plain = text.replace(/!?\[[^\]]*\]\((?:<([^<>\r\n]+)>|([^)]+))\)/g, (match, bracketed, bare) => {
        if (bracketed) addExact(bracketed);
        else add(bare);
        return " ".repeat(match.length);
      });
      plain = plain.replace(/`([^`\n]+)`/g, (match, source) => {
        const value = cleanCandidate(source);
        if (/[/\\]$/.test(value)) directory = value;
        else {
          const base = directory || soleDirectory;
          add(base && !/[/\\]/.test(value) ? `${base}${value}` : value);
        }
        return " ".repeat(match.length);
      });
      plain = plain.replace(/https?:\/\/[^\s<>"'`]+/gi, (source) => {
        add(source);
        return " ".repeat(source.length);
      });

      if (soleDirectory) {
        const filenamePattern = new RegExp(String.raw`[\x60'"]([^\x60'"/\\\n]+\.(?:${ext})(?:\?[^\x60'"\s]*)?)[\x60'"]`, "gi");
        for (const match of text.matchAll(filenamePattern)) add(`${soleDirectory}${match[1]}`);
      }

      const pathPattern = new RegExp(
        String.raw`(?:\/|\.\.?\/|[\w.-]+\/)[^\s<>"'\x60()\[\]{}]+?\.(?:${ext})(?:\?[^\s<>"'\x60]*)?`,
        "gi",
      );
      for (const match of plain.matchAll(pathPattern)) add(match[0]);
      return found;
    }

    function toolArgumentText(raw) {
      try {
        const text = [];
        const visit = (value) => {
          if (typeof value === "string") text.push(value);
          else if (value && typeof value === "object") Object.values(value).forEach(visit);
        };
        visit(JSON.parse(raw));
        return text.join("\n");
      } catch (_error) {
        return raw;
      }
    }

    const mediaMentionsDefinition = {
      kind: "inline-media-mentions",
      match: (event) => {
        if (event.type === "turn/start") return { id: String(event.data.turn), role: "start" };
        if (event.type === "tool/call") return { id: String(event.data.turn), role: "update" };
        return null;
      },
      start: (_context, match) => ({ turn: match.event.data.turn, texts: [] }),
      update: (context, match) => typeof match.event.data.arguments !== "string" ? context.state : {
        ...context.state,
        texts: [...context.state.texts, { seq: match.event.seq, text: toolArgumentText(match.event.data.arguments) }],
      },
      buildLocationData: (context, scope) => scope !== "turn" || context.state === undefined ? null : {
        kind: "turn",
        turn: context.state.turn,
        key: "inline-media-mentions",
        value: { texts: context.state.texts },
      },
    };

    function selectMedia(owner) {
      const text = [];
      const mentions = owner.turn.data && owner.turn.data.get("inline-media-mentions");
      if (mentions) {
        text.push(...mentions.texts.filter((entry) => entry.seq <= owner.seq).map((entry) => entry.text));
      }
      for (const step of owner.turn.steps) {
        const assistant = step.data.get("assistant-step");
        if (!assistant || !assistant.finalNode || assistant.finalNode.seq > owner.seq || !Array.isArray(assistant.blocks)) continue;
        text.push(...assistant.blocks
          .filter((block) => block && block.kind === "text" && typeof block.text === "string")
          .map((block) => block.text));
      }
      const candidates = extractCandidates(text.join("\n"));
      return candidates.length === 0 ? null : candidates;
    }

    function normalizeComfyOrigin(input) {
      if (typeof input !== "string") return null;
      let raw = input.trim();
      if (!raw) return null;
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `http://${raw}`;
      let url;
      try {
        url = new URL(raw);
      } catch (_error) {
        return null;
      }
      if ((url.protocol !== "http:" && url.protocol !== "https:") || !url.hostname) return null;
      if (url.username || url.password) return null;
      const host = url.hostname;
      if (!/^[a-z0-9.-]+$/i.test(host) && !/^\[[0-9a-f:.%]+\]$/i.test(host)) return null;
      if ((url.pathname !== "" && url.pathname !== "/") || url.search || url.hash) return null;
      const port = url.port || (url.protocol === "https:" ? "443" : "8188");
      return new URL(`${url.protocol}//${host}:${port}`);
    }

    function isComfySource(source, comfyUrl) {
      try {
        const url = new URL(source);
        if (url.protocol !== "http:" && url.protocol !== "https:") return false;
        const port = url.port || (url.protocol === "https:" ? "443" : "80");
        if (COMFY_HOSTS.has(url.hostname) && COMFY_PORTS.has(port)) return true;
        const canonical = normalizeComfyOrigin(comfyUrl || COMFY_DEFAULT_URL);
        const canonicalPort = canonical ? (canonical.port || (canonical.protocol === "https:" ? "443" : "8188")) : "";
        return !!canonical && url.hostname === canonical.hostname && port === canonicalPort;
      } catch (_error) {
        return false;
      }
    }

    function mediaTransport(source, comfyUrl) {
      if (!/^https?:\/\//i.test(source)) return "workspace";
      return isComfySource(source, comfyUrl) ? "comfy-proxy" : "direct";
    }

    function basename(source) {
      try {
        const url = new URL(source);
        const filename = url.searchParams.get("filename");
        if (filename) return filename.split(/[\\/]/).pop();
        return decodeURIComponent(url.pathname.split("/").pop() || source);
      } catch (_error) {
        return source.split(/[\\/]/).pop() || source;
      }
    }

    function MediaCard({ candidate, connection, sessionId, imageMaxPx, comfyUrl, t }) {
      const transport = mediaTransport(candidate.source, comfyUrl);
      const proxied = transport !== "direct";
      const origin = transport === "comfy-proxy" ? comfyUrl : null;
      const [state, setState] = useState(() => proxied
        ? { status: "loading", src: "" }
        : { status: "ready", src: candidate.source });
      const [expanded, setExpanded] = useState(false);

      useEffect(() => {
        if (!proxied) {
          setState({ status: "ready", src: candidate.source });
          return undefined;
        }
        const controller = new AbortController();
        let active = true;
        setState({ status: "loading", src: "" });
        connection.rpc.call(
          CHANNEL,
          ENDPOINT,
          { source: candidate.source, sessionId },
          controller.signal,
        ).then((result) => {
          if (!active) return;
          if (!result.ok || !result.value || typeof result.value.dataUrl !== "string") {
            setState({ status: "failed", src: "" });
            return;
          }
          setState({ status: "ready", src: result.value.dataUrl });
        }).catch(() => {
          if (active) setState({ status: "failed", src: "" });
        });
        return () => {
          active = false;
          controller.abort();
        };
      }, [candidate.source, origin, connection, proxied, sessionId]);

      useEffect(() => {
        if (!expanded) return undefined;
        const close = (event) => {
          if (event.key === "Escape") setExpanded(false);
        };
        window.addEventListener("keydown", close);
        return () => window.removeEventListener("keydown", close);
      }, [expanded]);

      if (state.status === "failed") return null;
      if (state.status === "loading") {
        return h("div", {
          style: {
            color: "var(--dsw-alias-label-tertiary)",
            fontSize: 12,
            padding: "8px 0",
          },
        }, t("loading", { filename: basename(candidate.source) }));
      }

      const common = {
        src: state.src,
        title: candidate.source,
        onError: () => setState({ status: "failed", src: "" }),
        style: {
          display: "block",
          width: "100%",
          maxHeight: imageMaxPx || 380,
          borderRadius: 10,
          background: "var(--dsw-alias-bg-layer-2)",
          objectFit: "contain",
        },
      };

      let media;
      if (candidate.kind === "video") {
        media = h("video", { ...common, controls: true, preload: "metadata" });
      } else if (candidate.kind === "audio") {
        media = h("audio", {
          ...common,
          controls: true,
          preload: "metadata",
          style: { ...common.style, minHeight: 42 },
        });
      } else {
        media = h("button", {
          type: "button",
          onClick: () => setExpanded(true),
          "aria-label": t("enlarge", { filename: basename(candidate.source) }),
          style: {
            display: "block",
            width: "100%",
            cursor: "zoom-in",
            background: "transparent",
            border: 0,
            padding: 0,
          },
        }, h("img", { ...common, alt: basename(candidate.source), loading: "lazy" }));
      }

      return h("div", {
        style: {
          minWidth: 0,
          overflow: "hidden",
          border: "1px solid var(--dsw-alias-border-l3)",
          borderRadius: 12,
          padding: 8,
        },
      },
      media,
      h("div", {
        title: candidate.source,
        style: {
          color: "var(--dsw-alias-label-tertiary)",
          fontSize: 12,
          overflow: "hidden",
          padding: "6px 2px 0",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        },
      }, basename(candidate.source)),
      expanded && candidate.kind === "image" ? h("div", {
        role: "dialog",
        "aria-modal": "true",
        onClick: () => setExpanded(false),
        style: {
          alignItems: "center",
          background: "rgba(0,0,0,.86)",
          cursor: "zoom-out",
          display: "flex",
          inset: 0,
          justifyContent: "center",
          padding: 24,
          position: "fixed",
          zIndex: 9999,
        },
      }, h("img", {
        src: state.src,
        alt: basename(candidate.source),
        style: { maxHeight: "calc(100vh - 48px)", maxWidth: "calc(100vw - 48px)", objectFit: "contain" },
      })) : null);
    }

    function MediaTailContent({ matched, connection, sessionId, t }) {
      const [remoteSettings, setRemoteSettings] = useState(null);
      const [settings, setSettings] = useState(() => readSettings());
      useEffect(() => {
        let active = true;
        void fetchRemoteSettings(connection).then((value) => {
          if (active) setRemoteSettings(value);
        });
        return () => { active = false; };
      }, [connection]);
      useEffect(() => {
        setSettings(readSettings(remoteSettings));
        return settingsForm?.subscribe(() => setSettings(readSettings(remoteSettings)));
      }, [remoteSettings]);
      const candidates = useMemo(() => matched.slice(0, settings.displayCap), [matched, settings.displayCap]);
      if (!settings.autoRender) return null;
      const title = t("title");
      return h("section", {
        "aria-label": title,
        style: { marginTop: 14 },
      },
      h("div", {
        style: {
          color: "var(--dsw-alias-label-tertiary)",
          fontSize: 12,
          marginBottom: 6,
        },
      }, title),
      h("div", {
        style: {
          display: "grid",
          gap: 10,
          gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))",
        },
      }, candidates.map((candidate) => h(MediaCard, {
        candidate,
        comfyUrl: settings.comfyUrl,
        connection,
        imageMaxPx: settings.imageMaxPx,
        key: candidate.source,
        sessionId,
        t,
      }))));
    }

    function MediaTail(props) {
      const matched = selectMedia(props);
      return matched === null ? null : h(MediaTailContent, { ...props, matched });
    }

    const LOCALE_NS = "inlineMedia";
    const LOCALES = {
      zh: {
        title: "媒体预览",
        loading: "正在加载 {filename}…",
        loadingSettings: "正在加载设置…",
        enlarge: "放大 {filename}",
        autoRender: "自动预览",
        autoRenderHint: "在对话中显示图片、视频和音频。",
        autoRenderOffHint: "关闭后仍会识别媒体，但不显示预览。",
        displayCap: "每轮预览上限",
        displayCapHint: "{min}–{max} 项",
        imageMaxPx: "预览最大高度",
        imageMaxPxHint: "{min}–{max} px",
        decrease: "减小{label}",
        increase: "增大{label}",
        comfyUrl: "ComfyUI 地址（可选）",
        comfyUrlHint: "仅用于 ComfyUI 链接。留空使用 DSH 主机默认地址。",
        comfyUrlError: "地址无效。请填写服务器地址，例如 http://127.0.0.1:8188。",
        autosave: "更改会自动保存到当前配置。",
        saving: "正在保存…",
        saved: "已保存到当前配置。",
        saveError: "未能保存更改。请重试。",
        reset: "恢复默认设置",
        writable: "当前连接无法保存设置。",
      },
      en: {
        title: "Media preview",
        loading: "Loading {filename}…",
        loadingSettings: "Loading settings…",
        enlarge: "Enlarge {filename}",
        autoRender: "Automatic previews",
        autoRenderHint: "Show images, videos, and audio in conversations.",
        autoRenderOffHint: "DSH still detects media when previews are off.",
        displayCap: "Preview limit per turn",
        displayCapHint: "{min}–{max} items",
        imageMaxPx: "Maximum preview height",
        imageMaxPxHint: "{min}–{max} px",
        decrease: "Decrease {label}",
        increase: "Increase {label}",
        comfyUrl: "ComfyUI address (optional)",
        comfyUrlHint: "Only ComfyUI links use this address. Leave it blank for the default on the DSH host.",
        comfyUrlError: "Invalid address. Enter a server address such as http://127.0.0.1:8188.",
        autosave: "DSH saves changes automatically.",
        saving: "Saving…",
        saved: "DSH saved your changes to the current profile.",
        saveError: "DSH could not save your changes. Try again.",
        reset: "Reset to defaults",
        writable: "This connection cannot save settings.",
      },
    };

    const SETTINGS_CSS = `
      .inline-media-settings {
        width: 100%; min-width: 0; padding: 8px 0;
        color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 22px;
        --stroke: var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3));
        --control: var(--dsw-alias-bg-module-platform, var(--dsw-alias-interactive-bg-hover));
        --accent: var(--dsw-alias-state-business-primary, #4176e6);
      }
      .inline-media-settings h2 { margin: 0 0 24px; font-size: 18px; line-height: 28px; font-weight: 550; }
      .inline-media-settings .group {
        padding: 0 18px; border: 1px solid var(--stroke); border-radius: 18px;
        background: var(--dsw-alias-settings-card-fill);
      }
      .inline-media-settings :is(.row, footer) {
        display: flex; align-items: center; justify-content: space-between; gap: 10px 12px;
      }
      .inline-media-settings .row { padding: 17px 0; }
      .inline-media-settings .row + .row { flex-wrap: wrap; border-top: 1px solid var(--dsw-alias-border-l2); }
      .inline-media-settings small {
        display: block; margin-top: 3px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px;
        text-wrap: balance;
      }
      .inline-media-settings :is(button, input) {
        box-sizing: border-box; margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit;
      }
      .inline-media-settings label.row { margin-inline: -18px; padding-inline: 18px; }
      .inline-media-settings label.row:has(:enabled), .inline-media-settings :is(button, [role=switch]):enabled { cursor: pointer; }
      .inline-media-settings :disabled { opacity: .45; cursor: not-allowed; }
      .inline-media-settings :focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--accent)); outline-offset: 2px; }
      .inline-media-settings [role=switch] {
        appearance: none; flex: none; width: 42px; height: 24px; padding: 3px;
        border-radius: 22px; corner-shape: round; background: var(--dsw-alias-border-l4, var(--stroke));
      }
      .inline-media-settings [role=switch]::before {
        content: ""; display: block; width: 18px; height: 18px; border-radius: 50%; corner-shape: round;
        background: var(--dsw-alias-label-on-color, white); box-shadow: 0 1px 3px #0002;
      }
      .inline-media-settings [role=switch]:checked { background: var(--accent); }
      .inline-media-settings [role=switch]:checked::before { transform: translateX(18px); }
      @media (prefers-reduced-motion: no-preference) {
        .inline-media-settings [role=switch]::before { transition: transform .15s ease; }
      }
      .inline-media-settings .stepper {
        display: flex; align-items: center; border-radius: 10px; background: var(--control);
      }
      .inline-media-settings .stepper button { width: 36px; height: 36px; border-radius: 10px; font-size: 19px; }
      .inline-media-settings .stepper input {
        appearance: textfield; width: 54px; text-align: center; border-inline: 1px solid var(--dsw-alias-border-l2);
        font-size: 15px; font-variant-numeric: tabular-nums;
      }
      .inline-media-settings input::-webkit-inner-spin-button { appearance: none; margin: 0; }
      .inline-media-settings .address { margin-top: 22px; padding-block: 16px 17px; }
      .inline-media-settings .address input {
        display: block; width: 100%; margin-top: 10px; padding: 7px 12px;
        border: 1px solid var(--stroke); border-radius: 9px;
      }
      .inline-media-settings .address input::placeholder { color: var(--dsw-alias-label-secondary); }
      .inline-media-settings .address input[aria-invalid=true] { border-color: var(--dsw-alias-state-error-primary); }
      .inline-media-settings [role=alert] { color: var(--dsw-alias-state-error-primary); }
      .inline-media-settings footer { margin-top: 16px; flex-wrap: wrap; }
      .inline-media-settings footer button { padding: 7px 12px; border-radius: 10px; background: var(--control); font-size: 13px; }
      .inline-media-settings button:enabled:hover { background: var(--dsw-alias-button-ghost-active-hover); }
      @media (pointer: coarse) {
        .inline-media-settings .stepper button { width: 44px; }
        .inline-media-settings :is(.stepper, .address) input { font-size: 16px; }
        .inline-media-settings :is(button, input:not([role=switch])) { min-height: 44px; }
      }
    `;

    function MediaSettingsSection({ form, connection, t }) {
      const id = React.useId();
      const [snap, setSnap] = useState(() => form?.getSnapshot());
      const [remoteSettings, setRemoteSettings] = useState();
      const [drafts, setDrafts] = useState({});
      const [saveState, setSaveState] = useState({ status: "autosave" });
      useEffect(() => (form ? form.subscribe(() => setSnap(form.getSnapshot())) : undefined), [form]);
      useEffect(() => {
        let active = true;
        void fetchRemoteSettings(connection).then((value) => {
          if (active) setRemoteSettings(value ?? null);
        });
        return () => { active = false; };
      }, [connection]);
      const section = (...children) => h("section", { className: "inline-media-settings", "aria-labelledby": id },
        h("style", null, SETTINGS_CSS),
        h("h2", { id }, t("title")),
        ...children);
      if (!snap?.value && remoteSettings === undefined) {
        return section(h("small", { role: "status" }, t("loadingSettings")));
      }
      const settings = { ...(snap?.value ?? remoteSettings ?? DEFAULT_SETTINGS), ...saveState.values };
      const writable = snap?.writable === true && typeof form.set === "function" && typeof form.mutate === "function";
      const status = writable ? saveState.status : "writable";
      const autoRender = settings.autoRender !== false;
      const comfyUrl = typeof settings.comfyUrl === "string" ? settings.comfyUrl : DEFAULT_SETTINGS.comfyUrl;
      const address = (drafts.comfyUrl ?? comfyUrl).trim();
      const invalid = address !== "" && !normalizeComfyOrigin(address);
      const save = async (values, request) => {
        setSaveState((prev) => ({ status: "saving", request, values: { ...prev.values, ...values } }));
        const accepted = await request.catch(() => false);
        setSaveState((prev) => prev.request === request
          ? { status: accepted === false ? "saveError" : "saved" }
          : prev);
      };
      const change = (field, next) => {
        if (writable) void save({ [field]: next }, form.set(field, next));
      };
      const reset = () => {
        if (!writable) return;
        setDrafts({});
        const ops = Object.keys(DEFAULT_SETTINGS).map((field) => ({ op: "unset", path: [field] }));
        void save(DEFAULT_SETTINGS, form.mutate(ops));
      };
      const inputProps = (field, current, next) => ({
        id: `${id}-${field}`,
        name: field,
        value: drafts[field] ?? String(current),
        disabled: !writable,
        "aria-describedby": `${id}-${field}-hint`,
        onChange: (event) => setDrafts({ ...drafts, [field]: event.target.value }),
        onKeyDown: (event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.blur();
          }
        },
        onBlur: () => {
          if (drafts[field] === undefined || next === null) return;
          setDrafts({ ...drafts, [field]: undefined });
          if (next !== current) change(field, next);
        },
      });
      const numberRow = (field, min, max) => {
        const label = t(field);
        const current = clampInt(settings[field], min, max, DEFAULT_SETTINGS[field]);
        const next = drafts[field] ? clampInt(Number(drafts[field]), min, max, current) : current;
        const step = (delta) => h("button", {
          type: "button",
          "aria-label": t(delta < 0 ? "decrease" : "increase", { label }),
          disabled: !writable || next + delta < min || next + delta > max,
          onClick: () => change(field, next + delta),
        }, delta < 0 ? "−" : "+");
        return h("div", { className: "row" },
          h("div", null,
            h("label", { htmlFor: `${id}-${field}` }, label),
            h("small", { id: `${id}-${field}-hint` }, t(`${field}Hint`, { min, max })),
          ),
          h("div", { className: "stepper" },
            step(-1),
            h("input", { ...inputProps(field, current, next), type: "number", inputMode: "numeric", min, max, step: 1 }),
            step(1),
          ),
        );
      };
      return section(
        h("div", { className: "group" },
          h("label", { className: "row" },
            h("span", null, t("autoRender"),
              h("small", { id: `${id}-auto-hint` }, t(autoRender ? "autoRenderHint" : "autoRenderOffHint"))),
            h("input", {
              type: "checkbox",
              role: "switch",
              "aria-label": t("autoRender"),
              "aria-describedby": `${id}-auto-hint`,
              checked: autoRender,
              disabled: !writable,
              onChange: (event) => change("autoRender", event.target.checked),
            }),
          ),
          numberRow("displayCap", 1, 30),
          numberRow("imageMaxPx", 160, 1200),
        ),
        h("div", { className: "group address" },
          h("label", { htmlFor: `${id}-comfyUrl` }, t("comfyUrl")),
          h("input", {
            ...inputProps("comfyUrl", comfyUrl, invalid ? null : address),
            type: "text",
            inputMode: "url",
            maxLength: 512,
            spellCheck: false,
            autoComplete: "off",
            placeholder: "http://127.0.0.1:8188",
            "aria-invalid": invalid,
          }),
          h("small", { id: `${id}-comfyUrl-hint`, role: invalid ? "alert" : undefined },
            t(invalid ? "comfyUrlError" : "comfyUrlHint")),
        ),
        h("footer", null,
          h("small", { role: status === "saveError" ? "alert" : "status" }, t(status)),
          h("button", { type: "button", onClick: reset, disabled: !writable }, t("reset")),
        ));
    }

    function MediaSettingsIcon({ size }) {
      return h("svg", {
        width: size, height: size, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor",
        strokeWidth: 1.35, strokeLinejoin: "round", "aria-hidden": true,
      },
      h("rect", { x: 1.5, y: 2, width: 13, height: 12, rx: 3 }),
      h("circle", { cx: 5.5, cy: 5.7, r: 1.2, fill: "currentColor", stroke: "none" }),
      h("path", { d: "M2 12.2 5.9 8.3l2.2 2.2 3.2-3.2 3.2 3.2" }));
    }

    const name = "dsh-inline-media-viewer";
    const inject = ["slots", "connection", "configForms", "locale", "uiConversation"];

    function apply(ctx) {
      const required = {
        "ctx.get": ctx.get,
        "ctx.effect": ctx.effect,
        "uiConversation.events.register": ctx.uiConversation?.events?.register,
        "locale.register": ctx.locale?.register,
        "locale.bind": ctx.locale?.bind,
        "slots.inject": ctx.slots?.inject,
        "slots.register": ctx.slots?.register,
        "configForms.get": ctx.configForms?.get,
      };
      const skip = (method) => console.warn(
        `[${name}] DSH lacks ${method}. Use a compatible DSH version to enable the client. ` +
        `DSH 缺少 ${method}。请使用兼容的 DSH 版本启用客户端。`,
      );
      const missing = Object.keys(required).find((method) => typeof required[method] !== "function");
      if (missing) return skip(missing);
      const connection = ctx.get("connection");
      if (typeof connection?.rpc?.call !== "function") return skip("connection.rpc.call");
      const form = ctx.configForms.get(SETTINGS_NAMESPACE);
      if (form) {
        if (typeof form.getSnapshot !== "function") return skip("form.getSnapshot");
        if (typeof form.subscribe !== "function") return skip("form.subscribe");
      }

      ctx.uiConversation.events.register(mediaMentionsDefinition);
      ctx.effect(() => ctx.locale.register(LOCALE_NS, LOCALES), "inline-media: dictionaries");
      const t = ctx.locale.bind(LOCALE_NS);
      settingsForm = form;
      ctx.effect(() => () => {
        settingsForm = null;
        remoteSettingsRequest = null;
      }, "inline-media: client settings");
      ctx.slots.inject("conversation.chat.turnTail", () => ctx.slots.register({
        name: "conversation.chat.turnTail",
        id: "inline-media",
        locale: LOCALE_NS,
        inject: () => ({ connection }),
      }, MediaTail));
      ctx.slots.inject("settings.section", () => ctx.slots.register({
        name: "settings.section",
        id: "inline-media",
        order: 25,
        label: () => t("title"),
        locale: LOCALE_NS,
        inject: () => ({ form, connection }),
      }, MediaSettingsSection));
      ctx.slots.inject("settings.section.icon", () => ctx.slots.register({
        name: "settings.section.icon",
        id: "inline-media",
      }, MediaSettingsIcon));
    }

    exports.apply = apply;
    exports.inject = inject;
    exports.name = name;
    exports.testing = Object.freeze({ extractCandidates, fetchRemoteSettings, MediaCard, mediaMentionsDefinition, mediaTransport, readSettings, selectMedia, toolArgumentText });
    return module.exports;
  },
});
