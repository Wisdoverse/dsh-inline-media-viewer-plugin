# Changelog

## 1.0.20 (2026-12-30)

- Group the preview settings in DSH Web. Add a switch for automatic previews and stepper buttons for the preview limit and height.
- Let users type a complete number before the client applies the limits. Keep the latest edits visible while DSH saves them.
- Show the save status and flag invalid ComfyUI addresses without replacing the saved address.
- Verify the settings in Chrome on DSH v0.4.0-rc.1 with English and Chinese labels, light and dark themes, and touch emulation.

## 1.0.19 (2026-12-29)

- Keep the DSH minimum at `0.1.7-rc.2`. Check host and client methods at startup so compatible DSH updates work without a new plugin release.
- Keep previews available when the settings form lacks write methods.
- Preserve leading punctuation in filenames and trailing parentheses in URL parameters inside angle brackets.
- Test installation, settings, and image previews in DSH Web before publication. Check the npm tags `latest` and `next` daily.

## 1.0.18 (2026-12-28)

- Add DSH v0.4.0-rc.1 to `engines.dsh`. DSH rejected version 1.0.17 during installation.
- Preserve parentheses in media paths when Markdown links enclose the paths in angle brackets.
- Verify previews in saved sessions and new replies in Chrome on DSH v0.4.0-rc.1.
- Check playback, settings, language changes, and workspace limits. Test the ComfyUI proxy with a local HTTP service.

## 1.0.17 (2026-12-16)

- Add DSH v0.3.0-rc.2 to `engines.dsh`. DSH rejected version 1.0.16 during installation.
- Use the active DSH language for the preview heading, loading message, and image enlargement button.
- Pass 32 Web and API checks in Chrome on DSH v0.3.0-rc.2, including playback, settings, language changes, and workspace limits.
- Test the ComfyUI proxy with a local HTTP service.

## 1.0.16 (2026-11-26)

- Extend the DSH compatibility range through v0.2.2-rc.5 and include v0.2.3-alpha.2.
- Resolve saved-session preview paths from the working directory calculated by DSH, including host workspace moves on v0.2.3-alpha.2.
- Accept the Cordis and Schemastery prereleases that DSH v0.2.3-alpha.2 includes.
- Pass 29 Web and API checks in Microsoft Edge on each of DSH v0.2.2-rc.5 and v0.2.3-alpha.2.
- Check ComfyUI media transfers with a local HTTP service.

## 1.0.15 (2026-11-18)

- Extend the DSH compatibility range through v0.2.2-rc.3. The previous upper bound caused DSH v0.2.2 to disable the plugin.
- Pass all 28 Web and API checks on each of DSH v0.2.2-rc.1 and v0.2.2-rc.3 in Microsoft Edge.
- Pass unit, host, and lint checks.
- Check host compatibility with Cordis 4.1.0 and Schemastery 3.19.0 within the declared peer dependency ranges.
- Correct the client read-only message and documentation. DSH controls authorization, and authenticated browser owners can persist settings through trusted remote connections. We did not change host access control.
- Use a local HTTP protocol fixture for ComfyUI responses. ComfyUI generation workflows remain unchecked.

## 1.0.14 (2026-11-01)

- Extend the DSH compatibility range through v0.2.1-rc.5.
- Check the upstream API changes and run the host tests with the rc.5 dependencies.
- Verify live settings and PNG reads on rc.5.
- Verify PNG preview, image enlargement, WAV and MP4 playback, and preview restoration after reload in Firefox.
- Verify the settings page. ComfyUI and settings writes remain untested on rc.5.

## 1.0.13 (2026-10-26)

- Support DSH v0.2.1-rc.2 and v0.2.1-rc.3. Declare the supported range through `engines.dsh`.
- Read local media from the current session directory. Restore the last directory change for stored sessions.
- Keep the session header fallback for earlier DSH versions without the working-directory service.
- Add regression checks for directory changes and workspace containment in live and stored sessions.
- Recognize SVG mentions in the client.
- Refresh previews after ComfyUI origin changes. Restore direct URLs when a source no longer matches that origin.
- Check the proxy response Content-Type before reading its body. Reject missing types and non-media types.
- Add regression checks for media types, preview refresh, symlink escapes, directories, and oversized local files.
- Pass all 28 Web and API checks on both DSH v0.2.1-rc.2 and v0.2.1-rc.3 in Microsoft Edge.
- Check PNG, SVG, MP4, WebM, and WAV through workspace reads, direct HTTP URLs, and the ComfyUI proxy.
- Check settings persistence, reset, display limits, auto-render, image enlargement, and Escape dismissal.
- Check authentication, workspace containment, redirects, response size limits, and rejection of non-media responses.
- ComfyUI responses came from a local HTTP fixture. ComfyUI generation workflows remain unchecked.

## 1.0.12

- Verify the current source on DSH v0.2.0-rc.2: Web settings load and persist, authenticated ComfyUI image reads succeed, and unauthenticated reads are rejected; the plugin-facing APIs used here are unchanged from v0.1.7-rc.2.
- Replace the removed `settingsScope` client service with live `Config` fields and `configForms`, fixing plugins stuck pending on DSH v0.1.7 and v0.2.0.
- Preserve remote read-only media preferences through the authenticated RPC channel.
- Register media endpoints on DSH's authenticated `/api` bridge; real v0.1.7 testing caught the old custom channel returning HTTP 405.
- Render the turn-tail media card from the slot's actual turn props; verified image display and enlargement in the v0.1.7-rc.2 Web UI.
- Align the profile entry id with the old `inline-media` settings section for migration.

## 1.0.11

- Register the authenticated RPC route inside a connection-injected context so
  Cordis can provide the Web server dependency during deferred setup.
- Verify host startup, the settings section, and HTTP health on DSH v0.1.5-rc.1.

## 1.0.10

- Promote 1.0.10-alpha.1 to the stable release without runtime changes.
- Verify plugin import and host startup on DSH v0.1.2-rc.1; retain the v0.1.3-alpha.1 API adaptation.
- Browser media playback and the final DSH v0.1.3 release have not been verified.

## 1.0.10-alpha.1

- Adapt to DSH v0.1.3-alpha.1: register host settings through `settings.register`,
  register client projections through `uiConversation.events`, and use the
  authenticated two-argument RPC registration contract.
- Remove the unused settings package peer dependency; consume the host-provided
  settings service and add a real-dependency host registration check.

## 1.0.9

- Collect media paths from tool-call arguments as well as the assistant's final
  text, so every image read during a turn remains available in its preview.

## 1.0.8 (deprecated)

- Preserve output-directory context across assistant steps in one turn, so a
  later final answer containing only media filenames still renders previews.
- Superseded by 1.0.9 because tool-call-only media references were not retained.

## 1.0.7 (deprecated)

- Resolve backticked media filenames against a preceding backticked directory,
  matching the common "output directory plus file list" response format.
- Superseded by 1.0.9 because it only inspected assistant text.

## 1.0.6

- Resolve workspace media from persisted session metadata when a historical
  conversation is no longer attached to a live host session.

## 1.0.5

- Register the browser bundle under the scoped package name expected by the
  DSH module loader.

## 1.0.4

- Read media candidates from the standard assistant-step projection so the
  first inline preview renders reliably.
- Avoid extracting duplicate paths from Markdown links, code spans, and URLs.

## 1.0.3

- Clarify and enforce the transport split: workspace files use the DSH host,
  regular HTTP(S) media loads directly, and only recognized ComfyUI URLs use
  the optional proxy.
- Mark ComfyUI as optional throughout the bilingual settings UI and README.

## 1.0.2

- Make the settings navigation and all setting copy react live to DSH's
  English/Chinese UI language through the standard locale slot contract.
- Add a dependency-free client registration test for both locale dictionaries
  and the settings locale namespace.

## 1.0.1

- Publish the plugin as `@wisdoverse/dsh-inline-media-viewer` for one-command
  installation through the DSH plugin manager.
- Align the bundle manifest, package metadata, and bilingual installation
  documentation with the scoped package name.

## 1.0.0

- **Initial public release.** Inline image/video/audio previews in the
  conversation tail (`conversation.chat.turnTail` projection): any media
  path or media URL mentioned in a chat turn renders inline under that
  turn.
- **Workspace-confined local reads** — a path renders only when it
  resolves inside the calling session's workspace root (`realpath` +
  containment; no symlink escapes).
- **Configurable ComfyUI proxy** — media URLs on the local aliases
  (`127.0.0.1`/`localhost` on port 8188) or on the configured server
  address are fetched server-side from the configured origin, with
  redirects refused, a 20 s timeout, and a 48 MiB cap.
- **Settings page** (媒体预览 / Media preview): auto-render toggle,
  per-turn cap (1–30), max media height (160–1200 px), ComfyUI server
  address — persisted through the DSH settings document (loopback
  writes).
- **Pure helpers** in a dependency-free `lib.js` with a zero-dependency
  unit test runner (`node test.mjs`), plus README, SECURITY, and MIT
  LICENSE.
