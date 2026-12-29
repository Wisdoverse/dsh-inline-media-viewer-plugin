import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import { chromium } from "playwright-core";

const home = await mkdtemp(join(await realpath(tmpdir()), "inline-media-"));
const cwd = join(home, "workspace");
const filename = "图 (1).svg";
const imagePath = join(cwd, filename);

const model = createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  if (!request.url.endsWith("/messages")) {
    response.writeHead(200, { "content-type": "application/json" }).end("{}");
    return;
  }
  const payload = JSON.parse(Buffer.concat(chunks));
  const text = payload.tools?.length ? `![preview](<${imagePath}>)` : "Preview check";
  const block = { type: "text", text };
  const message = {
    id: "msg_test", type: "message", role: "assistant", model: payload.model,
    content: [], usage: { input_tokens: 10, output_tokens: 0 },
  };
  if (!payload.stream) {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ ...message, content: [block], stop_reason: "end_turn" }));
    return;
  }
  response.writeHead(200, { "content-type": "text/event-stream" });
  for (const event of [
    { type: "message_start", message },
    { type: "content_block_start", index: 0, content_block: block },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 20 } },
    { type: "message_stop" },
  ]) response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  response.end();
});

function webAddress(web) {
  return new Promise((resolve, reject) => {
    web.once("error", reject);
    web.once("close", () => reject(new Error("DSH Web stopped before startup.")));
    for (const input of [web.stdout, web.stderr]) {
      createInterface({ input }).on("line", (line) => {
        const address = line.match(/http:\/\/127\.0\.0\.1:\d+\/\S*/);
        if (address) resolve(address[0]);
      });
    }
  });
}

let browser, web;
let step = "create the temporary workspace";
try {
  await mkdir(cwd);
  await writeFile(imagePath, '<svg xmlns="http://www.w3.org/2000/svg" width="37" height="17"><rect width="37" height="17"/></svg>');
  await once(model.listen(0, "127.0.0.1"), "listening");
  const origin = `http://127.0.0.1:${model.address().port}`;
  const env = {
    PATH: process.env.PATH, HOME: home, DSH_HOME: join(home, "dsh"), LANG: "en_US.UTF-8",
    DEEPSEEK_API_KEY: "mock-only", DEEPSEEK_BASE_URL: origin,
    DSH_TELEMETRY_DISABLED: "1", DSH_PRODUCT_ANALYTICS_OTLP_URL: origin + "/otel",
    npm_config_offline: "true", npm_config_update_notifier: "false",
  };
  async function run(command, args, dir = cwd) {
    step = `run ${command} ${args[0]}`;
    const { stdout } = await promisify(execFile)(command, args, { cwd: dir, env, timeout: 60000, killSignal: "SIGKILL" });
    return stdout.trim();
  }
  const version = await run("dsh", ["--version"]);
  assert.match(version, /^\d+\.\d+\.\d+[\w.+-]*$/);
  console.log("Checking DSH", version);
  const tarball = await run("npm", ["pack", "--ignore-scripts", "--pack-destination", home], import.meta.dirname);
  await run("dsh", ["web", "--help"]);
  await run("dsh", ["plugin", "--profile", "web", "add", join(home, tarball), "--offline"]);
  await run("dsh", ["headless", "--json", "Preview check"]);

  step = "start DSH Web";
  web = spawn("dsh", ["web", "--no-open", "--host", "127.0.0.1", "--port", "0"], {
    cwd, env, stdio: ["ignore", "pipe", "pipe"], timeout: 120000, killSignal: "SIGKILL",
  });
  const url = await webAddress(web);
  step = "start Chrome";
  browser = await chromium.launch({
    channel: "chrome", env,
    args: ["--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
  });
  const page = await browser.newPage({ locale: "en-US", serviceWorkers: "block" });
  page.setDefaultTimeout(15000);
  await page.route("**/*", (route) => new URL(route.request().url()).origin === new URL(url).origin
    ? route.continue() : route.abort());
  step = "open the saved session";
  await page.goto(url);
  const proceed = page.getByRole("button", { name: "Continue", exact: true });
  const session = page.getByRole("treeitem", { name: /Preview check|Untitled/i });
  const group = page.getByRole("treeitem", { name: "Ungrouped" });
  await proceed.or(session).or(group).first().waitFor();
  if (await proceed.isVisible()) await proceed.click();
  await session.or(group).first().waitFor();
  if (!await session.isVisible()) await group.click();
  step = "read the plugin settings";
  const [settings] = await Promise.all([
    page.waitForResponse("**/api/inline-media.settings"),
    session.click(),
  ]);
  assert.equal(settings.status(), 200);
  const { result } = await settings.json();
  assert.equal(result.ok, true);
  assert.equal(result.value.autoRender, true);
  step = "decode the preview image";
  const region = page.getByRole("region", { name: /Media preview|媒体预览/ });
  const image = region.getByAltText(filename, { exact: true });
  await image.waitFor();
  await image.evaluate((img) => img.decode());
  assert.equal(await image.evaluate((img) => img.naturalWidth), 37);
  console.log("DSH Web loaded the settings and displayed", filename);
} catch (error) {
  // DSH and Playwright errors can contain the browser login URL.
  console.error(`Could not ${step} (${error.code ?? error.name}).`);
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
  if (web?.pid && web.exitCode === null && web.signalCode === null) {
    const closed = once(web, "close");
    web.kill();
    const timer = setTimeout(() => web.kill("SIGKILL"), 5000);
    await closed;
    clearTimeout(timer);
  }
  model.close();
  model.closeAllConnections();
  await rm(home, { recursive: true, force: true });
}
