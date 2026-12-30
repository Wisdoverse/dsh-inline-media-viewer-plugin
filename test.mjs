/**
 * dsh-inline-media-viewer — unit tests.
 *
 * Pure-helper coverage plus a dependency-free client-registration smoke test.
 * Run with `node test.mjs` or `npm test` from the plugin directory.
 */

import assert from "node:assert/strict";
import { mkdtemp, mkdir, open, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { MAX_BYTES, MIME, testing } from "./lib.js";

function checkIncompatible(apply, method) {
  const warnings = [];
  const warn = console.warn;
  try {
    console.warn = (message) => warnings.push(message);
    apply();
  } finally {
    console.warn = warn;
  }
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /dsh-inline-media-viewer/);
  assert.ok(warnings[0].includes(method));
}

assert.equal(testing.extensionOf("movie.mp4"), "mp4");
assert.equal(testing.extensionOf("http://127.0.0.1:8188/view?filename=frame.png&type=temp"), "png");
assert.equal(testing.extensionOf("http://localhost:8188/view?filename=clip.mp4&subfolder=&type=output"), "mp4");
assert.equal(testing.mimeOf("exports/demo.webm"), "video/webm");
assert.equal(testing.mimeOf("audio/sound.mp3"), "audio/mpeg");
assert.equal(testing.mimeOf("images/animated.gif"), "image/gif");
assert.equal(testing.mimeOf("no-extension"), undefined);
assert.equal(testing.isInside("/workspace", "/workspace/out/video.mp4"), true);
assert.equal(testing.isInside("/workspace", "/workspace-other/video.mp4"), false);
assert.equal(testing.isInside("/workspace", "/workspace"), true);
assert.equal(testing.isInside("/workspace", "/workspace/../outside.mp4"), false);
let observations = 0;
let disposals = 0;
const sessionQuery = {
  async observeSession() {
    observations += 1;
    return { header: { cwd: "/persisted/workspace" }, [Symbol.dispose]() { disposals += 1; } };
  },
};
assert.equal(
  await testing.resolveSessionCwd(new Map([["live", { header: { cwd: "/live/workspace" } }]]), sessionQuery, "live"),
  "/live/workspace",
);
assert.equal(observations, 0);
assert.equal(await testing.resolveSessionCwd(new Map(), sessionQuery, "persisted"), "/persisted/workspace");
assert.equal(observations, 1);
assert.equal(disposals, 1);
const liveSession = { header: { cwd: "/original/workspace" } };
assert.equal(await testing.resolveSessionCwd(new Map([["live", liveSession]]), sessionQuery, "live", {
  get: (session) => {
    assert.equal(session, liveSession);
    return "/current/workspace";
  },
}), "/current/workspace");
assert.equal(observations, 1);
assert.equal(await testing.resolveSessionCwd(new Map(), {
  observeSession: async () => ({
    header: { cwd: "/original/workspace" },
    projections: { values: { workingDirectory: "/current/workspace" } },
    events: [
      { type: "working-directory/change", data: { cwd: "/legacy/workspace" } },
    ],
    [Symbol.dispose]() { disposals += 1; },
  }),
}, "persisted"), "/current/workspace");
assert.equal(disposals, 2);
// Default origin: ComfyUI's standard local address; loopback aliases are
// accepted and rewritten onto it.
assert.equal(
  testing.comfyUrl("http://127.0.0.1:8188/view?filename=frame.png").toString(),
  "http://127.0.0.1:8188/view?filename=frame.png",
);
assert.equal(
  testing.comfyUrl("http://localhost:8188/view?filename=frame.png").toString(),
  "http://127.0.0.1:8188/view?filename=frame.png",
);
assert.equal(testing.comfyUrl("https://example.com/frame.png"), null);
assert.equal(testing.comfyUrl("https://127.0.0.1:8443/frame.png"), null);

// Configured ComfyUI origin (settings-comfyUrl)
assert.equal(String(testing.normalizeComfyOrigin("127.0.0.1:8188")), "http://127.0.0.1:8188/");
assert.equal(String(testing.normalizeComfyOrigin("http://localhost:8188")), "http://localhost:8188/");
assert.equal(String(testing.normalizeComfyOrigin("https://comfy.example.com")), "https://comfy.example.com/");
assert.equal(String(testing.normalizeComfyOrigin("https://comfy.example.com:8443")), "https://comfy.example.com:8443/");
assert.equal(testing.normalizeComfyOrigin(""), null);
assert.equal(testing.normalizeComfyOrigin("   "), null);
assert.equal(testing.normalizeComfyOrigin("ftp://comfy.example.com:8188"), null);
assert.equal(testing.normalizeComfyOrigin("http://user:pw@comfy.example.com:8188"), null);
assert.equal(testing.normalizeComfyOrigin("http://comfy.example.com:8188/path"), null);
assert.equal(testing.normalizeComfyOrigin("http://comfy.example.com:8188?x=1"), null);
assert.equal(testing.normalizeComfyOrigin("http://bad host:8188"), null);
assert.equal(testing.normalizeComfyOrigin("http://host:99999"), null);
assert.ok(
  testing.allowedComfyOrigins(testing.normalizeComfyOrigin("http://comfy.example.com:8188")).has("comfy.example.com:8188"),
);

const CUSTOM_ORIGIN = "http://comfy.example.com:8188";
assert.equal(
  testing.comfyUrl("http://comfy.example.com:8188/view?filename=a.png", CUSTOM_ORIGIN).toString(),
  "http://comfy.example.com:8188/view?filename=a.png",
);
// Loopback aliases are still accepted but rewritten onto the custom origin.
assert.equal(
  testing.comfyUrl("http://127.0.0.1:8188/view?filename=a.png", CUSTOM_ORIGIN).toString(),
  "http://comfy.example.com:8188/view?filename=a.png",
);
// Non-matching hosts and ports stay rejected.
assert.equal(testing.comfyUrl("http://evil.example.com:8188/a.png", CUSTOM_ORIGIN), null);
assert.equal(testing.comfyUrl("http://comfy.example.com:8080/a.png", CUSTOM_ORIGIN), null);
// https-configured origins match through the scheme-aware default port.
const HTTPS_ORIGIN = testing.normalizeComfyOrigin("https://comfy.example.com");
assert.equal(
  testing.comfyUrl("https://comfy.example.com/view?filename=a.png", HTTPS_ORIGIN).toString(),
  "https://comfy.example.com/view?filename=a.png",
);
assert.equal(testing.comfyUrl("http://comfy.example.com:8080/a.png", HTTPS_ORIGIN), null);
assert.equal(testing.isInside(resolve("/tmp/a"), resolve("/tmp/a/b")), true);

// DSH supplies the active language to both the preview and the settings section.
let clientBundle;
const previousWindow = globalThis.window;
globalThis.window = {
  __ModuleLoader__: {
    load(bundle) {
      clientBundle = bundle;
    },
  },
};

try {
  await import(`./client/client.js?localization-test=${Date.now()}`);
  assert.ok(clientBundle);
  assert.equal(clientBundle.id, "@wisdoverse/dsh-inline-media-viewer");

  const hooks = [];
  let hookIndex = 0;
  let pendingEffects = [];
  const react = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useEffect: (effect, dependencies) => {
      const index = hookIndex++;
      const previous = hooks[index];
      if (previous && dependencies.every((value, i) => Object.is(value, previous.dependencies[i]))) return;
      pendingEffects.push(() => {
        previous?.dispose?.();
        hooks[index] = { dependencies, dispose: effect() };
      });
    },
    useId: () => "media",
    useMemo: (factory) => factory(),
    useState: (initial) => {
      const index = hookIndex++;
      if (!(index in hooks)) hooks[index] = typeof initial === "function" ? initial() : initial;
      return [hooks[index], (value) => {
        hooks[index] = typeof value === "function" ? value(hooks[index]) : value;
      }];
    },
  };
  const plugin = clientBundle.factory((name) => {
    assert.equal(name, "react");
    return react;
  });
  const render = (component, props) => {
    hookIndex = 0;
    pendingEffects = [];
    const view = component(props);
    for (const effect of pendingEffects) effect();
    return view;
  };
  assert.ok(plugin.inject.includes("uiConversation"));
  for (const [extension, mime] of Object.entries(MIME)) {
    const source = `media/sample.${extension}`;
    assert.deepEqual(plugin.testing.extractCandidates(`\`${source}\``), [
      { source, kind: mime.split("/", 1)[0] },
    ]);
  }
  const remotePreferences = { autoRender: false, displayCap: 4, imageMaxPx: 240, comfyUrl: "http://comfy.example.com:8188" };
  assert.deepEqual(plugin.testing.readSettings(remotePreferences), remotePreferences);
  let remoteReads = 0;
  const remoteConnection = { rpc: { call: async (channel, endpoint) => {
    assert.equal(channel, "/api");
    assert.equal(endpoint, "inline-media.settings");
    remoteReads += 1;
    return { ok: true, value: remotePreferences };
  } } };
  assert.deepEqual(await plugin.testing.fetchRemoteSettings(remoteConnection), remotePreferences);
  assert.deepEqual(await plugin.testing.fetchRemoteSettings(remoteConnection), remotePreferences);
  assert.equal(remoteReads, 1);

  let mediaReads = 0;
  const signals = [];
  const cardProps = {
    candidate: { source: "http://comfy.example.com:8188/frame.png", kind: "image" },
    t: (key, { filename }) => `${key} ${filename}`,
    sessionId: "live",
    comfyUrl: "http://comfy.example.com:8188",
    connection: { rpc: { call: async (_channel, _endpoint, _payload, signal) => {
      signals.push(signal);
      return { ok: true, value: { dataUrl: `data:image/png;base64,${++mediaReads}` } };
    } } },
  };
  const renderCard = async () => {
    const view = render(plugin.testing.MediaCard, cardProps);
    await Promise.resolve();
    return view;
  };
  assert.equal((await renderCard()).children[0], "loading frame.png");
  assert.equal((await renderCard()).children[0].props["aria-label"], "enlarge frame.png");
  assert.equal(mediaReads, 1);
  cardProps.comfyUrl = "https://comfy.example.com:8188";
  await renderCard();
  assert.equal(mediaReads, 2);
  assert.equal(signals[0].aborted, true);
  cardProps.comfyUrl = "http://other.example.com:8188";
  await renderCard();
  const directCard = await renderCard();
  assert.equal(mediaReads, 2);
  assert.equal(signals[1].aborted, true);
  assert.equal(directCard.children[0].children[0].props.src, cardProps.candidate.source);
  cardProps.candidate = { source: "frame.png", kind: "image" };
  await renderCard();
  assert.equal(mediaReads, 3);
  cardProps.comfyUrl = "http://another.example.com:8188";
  await renderCard();
  assert.equal(mediaReads, 3);

  assert.equal(plugin.testing.mediaTransport("outputs/frame.png", ""), "workspace");
  assert.equal(plugin.testing.mediaTransport("https://cdn.example.com/frame.png", ""), "direct");
  assert.equal(
    plugin.testing.mediaTransport("http://127.0.0.1:8188/view?filename=frame.png", ""),
    "comfy-proxy",
  );

  assert.deepEqual(
    plugin.testing.extractCandidates(
      "![poster](/data/dsh/home/xiang test/luke/poster.png)",
    ),
    [{ source: "/data/dsh/home/xiang test/luke/poster.png", kind: "image" }],
  );
  assert.deepEqual(
    plugin.testing.extractCandidates(
      "![图](</work/图 (1).png>) [video](</work/cut (final).mp4>) [sound](audio/test.wav)",
    ),
    [
      { source: "/work/图 (1).png", kind: "image" },
      { source: "/work/cut (final).mp4", kind: "video" },
      { source: "audio/test.wav", kind: "audio" },
    ],
  );
  assert.deepEqual(
    plugin.testing.extractCandidates("![图](<(1)封面.png>) [音频](<https://example.com/music.wav?part=(1)>)"),
    [
      { source: "(1)封面.png", kind: "image" },
      { source: "https://example.com/music.wav?part=(1)", kind: "audio" },
    ],
  );
  assert.deepEqual(
    plugin.testing.extractCandidates(
      "Outputs are in `/data/dsh/home/Linch/output/`: `00_three_views.png` and `01_front_view.png`.",
    ),
    [
      { source: "/data/dsh/home/Linch/output/00_three_views.png", kind: "image" },
      { source: "/data/dsh/home/Linch/output/01_front_view.png", kind: "image" },
    ],
  );
  assert.deepEqual(plugin.testing.selectMedia({
    seq: 10,
    turn: {
      steps: [{
        data: new Map([["assistant-step", {
          finalNode: { seq: 10 },
          blocks: [{ kind: "text", text: "luke/poster.png" }],
        }]]),
      }],
    },
  }), [{ source: "luke/poster.png", kind: "image" }]);
  assert.deepEqual(plugin.testing.selectMedia({
    seq: 20,
    turn: {
      steps: [
        { data: new Map([["assistant-step", {
          finalNode: { seq: 19 },
          blocks: [{ kind: "text", text: "Saved in `/data/dsh/home/Linch/output/`." }],
        }]]) },
        { data: new Map([["assistant-step", {
          finalNode: { seq: 20 },
          blocks: [{ kind: "text", text: "Files: `00_three_views.png`, `01_front_view.png`." }],
        }]]) },
      ],
    },
  }), [
    { source: "/data/dsh/home/Linch/output/00_three_views.png", kind: "image" },
    { source: "/data/dsh/home/Linch/output/01_front_view.png", kind: "image" },
  ]);
  const realToolCalls = [
    String.raw`{"code":"const files = [\"00_three_views.png\",\"01_front_view.png\",\"02_back_view.png\",\"03_side_view.png\"]; for (const f of files) await tools.read_image({ file_path: \"/data/dsh/home/Linch/output/\" + f });"}`,
    String.raw`{"code":"const files = [\"04_scene_lanyard.png\",\"05_scene_magnet_snap.png\",\"06_scene_desk_clock.png\",\"07_scene_wheel_click.png\"]; for (const f of files) await tools.read_image({ file_path: \"/data/dsh/home/Linch/output/\" + f });"}`,
  ];
  const mentionsDefinition = plugin.testing.mediaMentionsDefinition;
  let mentionsState = mentionsDefinition.start({}, {
    event: { type: "turn/start", data: { turn: 5 } },
  });
  for (const [index, argumentsRaw] of realToolCalls.entries()) {
    mentionsState = mentionsDefinition.update({ state: mentionsState }, {
      event: { type: "tool/call", seq: 10 + index, data: { turn: 5, arguments: argumentsRaw } },
    });
  }
  const mentionsLocation = mentionsDefinition.buildLocationData({ state: mentionsState }, "turn");
  assert.equal(mentionsLocation.key, "inline-media-mentions");
  assert.deepEqual(plugin.testing.selectMedia({
    seq: 30,
    turn: {
      data: { get: (key) => key === "inline-media-mentions" ? mentionsLocation.value : undefined },
      steps: [{ data: new Map([["assistant-step", {
        finalNode: { seq: 30 },
        blocks: [{ kind: "text", text: "三视图（`00_three_views.png`）与四张场景图。" }],
      }]]) }],
    },
  }), [
    "00_three_views.png", "01_front_view.png", "02_back_view.png", "03_side_view.png",
    "04_scene_lanyard.png", "05_scene_magnet_snap.png", "06_scene_desk_clock.png", "07_scene_wheel_click.png",
  ].map((filename) => ({ source: `/data/dsh/home/Linch/output/${filename}`, kind: "image" })));

  let activeLocale = "zh";
  let dictionaries;
  const registrations = [];
  const writes = [];
  let notifySettings;
  let acceptWrites = true;
  const form = {
    getSnapshot: () => ({ value: { autoRender: true }, writable: true }),
    subscribe: (listener) => {
      notifySettings = listener;
      return () => undefined;
    },
    set: async (field, value) => {
      writes.push([field, value]);
      return acceptWrites;
    },
    mutate: async () => true,
  };
  const ctx = {
    uiConversation: { events: { register: (definition) => {
      assert.equal(definition, mentionsDefinition);
    } } },
    effect: (setup) => setup(),
    get: (name) => {
      assert.equal(name, "connection");
      return remoteConnection;
    },
    locale: {
      bind: (namespace) => {
        assert.equal(namespace, "inlineMedia");
        return (key) => dictionaries[activeLocale][key] ?? key;
      },
      register: (namespace, next) => {
        assert.equal(namespace, "inlineMedia");
        dictionaries = next;
        return () => undefined;
      },
    },
    configForms: { get: (id) => {
      assert.equal(id, "inline-media");
      return form;
    } },
    slots: {
      inject: (_name, setup) => setup(),
      register: (options, component) => {
        registrations.push({ component, options });
        return () => undefined;
      },
    },
  };

  checkIncompatible(() => plugin.apply({
    ...ctx,
    get: () => ({ rpc: {} }),
    uiConversation: { events: { register: assert.fail } },
  }), "connection.rpc.call");
  assert.equal(dictionaries, undefined);
  assert.equal(registrations.length, 0);
  plugin.apply(ctx);
  assert.ok(plugin.inject.includes("configForms"));
  const tail = registrations.find(({ options }) => options.name === "conversation.chat.turnTail");
  assert.equal(tail.options.id, "inline-media");
  assert.equal(tail.options.locale, "inlineMedia");
  const rendered = tail.component({
    t: ctx.locale.bind(tail.options.locale),
    seq: 10,
    turn: { data: new Map(), steps: [{ data: new Map([["assistant-step", {
      finalNode: { seq: 10 }, blocks: [{ kind: "text", text: "![preview](test.png)" }],
    }]]) }] },
  });
  assert.deepEqual(rendered.props.matched, [{ source: "test.png", kind: "image" }]);
  assert.deepEqual(Object.keys(dictionaries).sort(), ["en", "zh"]);
  assert.deepEqual(Object.keys(dictionaries.en).sort(), Object.keys(dictionaries.zh).sort());

  const settings = registrations.find(({ options }) => options.name === "settings.section");
  assert.ok(settings);
  const icon = registrations.find(({ options }) => options.name === "settings.section.icon");
  assert.equal(icon.options.id, settings.options.id);
  assert.equal(settings.options.locale, "inlineMedia");
  assert.deepEqual(settings.options.inject(), { form, connection: remoteConnection });
  assert.equal(settings.options.label(), "媒体预览");
  assert.equal(rendered.type(rendered.props).props["aria-label"], "媒体预览");
  assert.match(dictionaries.zh.comfyUrl, /可选/);
  activeLocale = "en";
  assert.equal(settings.options.label(), "Media preview");
  assert.equal(rendered.type(rendered.props).props["aria-label"], "Media preview");
  assert.match(dictionaries.en.comfyUrl, /optional/i);

  hooks.length = 0;
  const settingsView = () => render(settings.component, { ...settings.options.inject(), t: ctx.locale.bind(settings.options.locale) });
  const find = (node, key, value) => node?.props?.[key] === value
    ? node : node?.children?.map((child) => find(child, key, value)).find(Boolean);
  const input = (name) => find(settingsView(), "name", name).props;
  input("imageMaxPx").onChange({ target: { value: "6" } });
  assert.equal(input("imageMaxPx").value, "6");
  input("imageMaxPx").onChange({ target: { value: "600" } });
  assert.deepEqual(writes, []);
  input("imageMaxPx").onBlur();
  assert.deepEqual(writes, [["imageMaxPx", 600]]);
  notifySettings();
  assert.equal(input("imageMaxPx").value, "600");
  input("comfyUrl").onChange({ target: { value: "http://localhost:8188/path" } });
  input("comfyUrl").onBlur();
  assert.equal(input("comfyUrl")["aria-invalid"], true);
  assert.equal(writes.length, 1);
  input("comfyUrl").onChange({ target: { value: CUSTOM_ORIGIN } });
  input("comfyUrl").onBlur();
  input("comfyUrl").onChange({ target: { value: "" } });
  input("comfyUrl").onBlur();
  assert.deepEqual(writes.slice(1), [["comfyUrl", CUSTOM_ORIGIN], ["comfyUrl", ""]]);
  acceptWrites = false;
  input("displayCap").onChange({ target: { value: "30" } });
  input("displayCap").onBlur();
  await new Promise(setImmediate);
  assert.equal(input("displayCap").value, "12");
  assert.equal(find(settingsView(), "role", "alert").children[0], dictionaries.en.saveError);

  for (const remoteForm of [
    undefined,
    { ...form, getSnapshot: () => ({ writable: false }) },
    { ...form, set: undefined },
    { ...form, mutate: undefined },
    form,
  ]) {
    hooks.length = 0;
    registrations.length = 0;
    plugin.apply({ ...ctx, configForms: { get: () => remoteForm } });
    assert.equal(registrations.length, 3);
    const section = registrations.find(({ options }) => options.name === "settings.section");
    const props = { ...section.options.inject(), t: (key) => key };
    let view = render(section.component, props);
    if (!remoteForm?.getSnapshot().value) {
      assert.equal(find(view, "role", "status").children[0], "loadingSettings");
      await new Promise(setImmediate);
      view = render(section.component, props);
      assert.equal(find(view, "name", "displayCap").props.value, "4");
    }
    assert.equal(find(view, "role", "switch").props.disabled, remoteForm !== form);
    assert.equal(find(view, "role", "status").children[0], remoteForm === form ? "autosave" : "writable");
  }
} finally {
  if (previousWindow === undefined) delete globalThis.window;
  else globalThis.window = previousWindow;
}

// Check host registration and workspace containment with the installed peer dependencies.
if (process.argv.includes("--host")) {
  const { apply, Config, MEDIA_SETTINGS_DEFAULTS } = await import("./index.js");
  assert.deepEqual(Object.fromEntries(Object.entries(Config({})).map(([field, value]) =>
    [field, value.get()])), MEDIA_SETTINGS_DEFAULTS);
  assert.throws(() => Config({ displayCap: 0 }));
  const routes = new Map();
  let settingsDisposed = false;
  const effects = [];
  const settings = { ...MEDIA_SETTINGS_DEFAULTS, comfyUrl: "invalid/path" };
  const hostCtx = {
    fiber: {},
    get: (name) => {
      assert.equal(name, "workingDirectory");
      return hostCtx.workingDirectory;
    },
    settings: {
      configure(options, owner) {
        assert.deepEqual(options, { auto: false });
        assert.equal(owner, hostCtx.fiber);
        return () => { settingsDisposed = true; };
      },
    },
    connection: { fetch: { register: (route) => {
      routes.set(route.path, route);
      return () => routes.delete(route.path);
    } } },
    effect: (setup) => effects.push(setup()),
    inject(services, setup) {
      assert.deepEqual(services, ["connection"]);
      setup(this);
    },
    sessions: new Map(),
    sessionQuery,
  };
  const config = Object.fromEntries(Object.keys(MEDIA_SETTINGS_DEFAULTS).map((field) =>
    [field, { get: () => settings[field] }]));
  checkIncompatible(() => apply({ ...hostCtx, connection: { fetch: {} } }, config), "connection.fetch.register");
  assert.equal(effects.length, 0);
  assert.equal(routes.size, 0);
  apply(hostCtx, config);
  const call = async (endpoint, payload) => {
    const route = routes.get(`/api/inline-media.${endpoint}`);
    assert.ok(route);
    const response = await route.fetch(new Request(`http://localhost${route.path}`, {
      method: "POST",
      body: JSON.stringify({ type: "client-request", rpcId: "test", method: `inline-media.${endpoint}`, payload }),
    }));
    return (await response.json()).result;
  };
  assert.deepEqual((await call("settings", {})).value, settings);
  assert.equal((await call("read", { source: "a.png", sessionId: "" })).ok, false);
  const request = { source: "http://localhost:8188/view?filename=a.png", sessionId: "live" };
  assert.match((await call("read", request)).error.message, /configured ComfyUI address is invalid/);
  settings.comfyUrl = "";
  assert.match((await call("read", { ...request, source: "https://example.com/a.png" })).error.message, /not an allowed ComfyUI/);
  const { createServer } = await import("node:http");
  const server = createServer((request, response) => {
    if (!request.url.startsWith("/missing")) {
      response.setHeader("Content-Type", request.url.startsWith("/invalid") ? "text/html" : "Image/WebP; charset=binary");
    }
    response.end("fixture");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    settings.comfyUrl = `http://127.0.0.1:${server.address().port}`;
    for (const path of ["invalid", "missing"]) {
      const rejected = await call("read", { ...request, source: `http://localhost:8188/${path}?filename=a.png` });
      assert.equal(rejected.ok, false);
      assert.match(rejected.error.message, /unsupported media type/);
    }
    const accepted = await call("read", request);
    assert.equal(accepted.value.mime, "image/webp");
    assert.equal(accepted.value.dataUrl, `data:image/webp;base64,${Buffer.from("fixture").toString("base64")}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    settings.comfyUrl = "";
  }
  const workspace = await mkdtemp(join(tmpdir(), "inline-media-"));
  try {
    const original = join(workspace, "original");
    const current = join(workspace, "current");
    await mkdir(original);
    await mkdir(current);
    await writeFile(join(original, "frame.png"), "original");
    await writeFile(join(current, "frame.png"), "current");
    await symlink(original, join(current, "outside"), process.platform === "win32" ? "junction" : "dir");
    await mkdir(join(current, "folder.png"));
    const oversized = await open(join(current, "large.png"), "w");
    try { await oversized.truncate(MAX_BYTES + 1); } finally { await oversized.close(); }
    hostCtx.sessions.set("live", { header: { cwd: original } });
    hostCtx.workingDirectory = { get: () => current };
    hostCtx.sessionQuery = { observeSession: async () => ({
      header: { cwd: original },
      projections: { values: { workingDirectory: current } },
      [Symbol.dispose]() {},
    }) };
    for (const sessionId of ["live", "persisted"]) {
      assert.equal((await call("read", { source: "frame.png", sessionId })).value.dataUrl,
        `data:image/png;base64,${Buffer.from("current").toString("base64")}`);
      for (const source of ["../original/frame.png", join(original, "frame.png"), "outside/frame.png"]) {
        assert.match((await call("read", { source, sessionId })).error.message, /outside the session workspace/);
      }
      assert.match((await call("read", { source: "folder.png", sessionId })).error.message, /not a file/);
      assert.match((await call("read", { source: "large.png", sessionId })).error.message, /exceeds/);
    }
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
  for (const dispose of effects) dispose();
  assert.equal(routes.size, 0);
  assert.equal(settingsDisposed, true);
}

console.log("dsh-inline-media-viewer tests passed");
