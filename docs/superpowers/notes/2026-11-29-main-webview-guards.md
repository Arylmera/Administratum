# Main webview guards: proof on Windows (2026-11-29)

The main webview can call every app command. Before this change it had no navigation guard, no new-window
handling and the default context menu, so a link in the page (for example untrusted issue text in the mailbox)
could be opened by the webview itself, outside the app's own URL checks (`mailbox_open`, `ci_open`).

## The guards (`src-tauri/src/webguard.rs`)

| Guard | What it does |
| --- | --- |
| `on_navigation` | Allows only the app's origin: `http://tauri.localhost` on Windows (`https` if the window sets `useHttpsScheme`), `tauri://localhost` on macOS and Linux, plus the dev server in a dev build (`cargo tauri dev`) that has one. Compared by scheme, host and port, never by prefix (`Url::origin` is opaque for `tauri:`, so it is not used). |
| `on_new_window` | Refuses every new window (`NewWindowResponse::Deny`). |
| `menuguard.js` | Release builds only, run before any page script. Suppresses the native context menu, except in a field or a contenteditable (paste) and on a non-empty selection whose target is not inside a link (copy). |

The main window is now built in `setup` from its `tauri.conf.json` entry (`create: false`), before anything looks
it up by label. The Linux strip's way back to the hall (`strip/linux.rs` `leave`) builds it through the same
function. Each refusal is logged: `webguard info: navigation refused: <url>` or `new window refused: <url>`.

## How it was proven

- **Builds.** Each build was a release build (`cargo tauri build --no-bundle`), with a throwaway identifier passed
  with `--config` (`com.arylmera.administratum.probe`). The identifier was never committed. It keeps the
  single-instance plugin from handing off to the installed app, and it gives the build its own data and WebView2
  folders. Each build ran with `--demo`.
- **Driver.** `tools/webguard_probe.mjs` starts the build with WebView2's debug port. It adds probe links to the
  page: one row per way to open a link, each row to `https://example.com/?via=<way>` and to a sink on
  `127.0.0.1:8124`. Then it reads the result.
- **What it reads.** It reads the page URL, every WebView2 target (a new window is a target), the sink's hits (a
  request that was sent) and the app log.
- **Input.** Clicks and keys went through CDP `Input.dispatchMouseEvent` and `dispatchKeyEvent`. Chromium routes
  these through the browser process, the same path as a mouse: a middle-click or a Ctrl-click on a link raises
  WebView2's `NewWindowRequested`, and a right-click raises its context menu.
- **Native menu.** One item in the native menu was clicked with a real OS mouse click (`SetCursorPos` and
  `mouse_event`) in the probe window. The computer-use input tools were not available in this session.
- **Red runs.** Each red run removed one guard in a separate build (`nonav`: `allowed(..) || true`; `nonew`:
  `Allow`; `nomenu`: no init script). The source was restored from the commit after each build. The guarded build
  was built from the commit itself.

## Results (release build, 14:26 to 14:37 UTC)

| Attempt | Guarded | Navigation guard removed | New-window guard removed | Menu guard removed |
| --- | --- | --- | --- | --- |
| click on a link | refused, page stays | **example.com and the sink load** | refused | refused |
| `location.href = …` | refused | **example.com and the sink load** | refused | refused |
| `location.assign(…)` | refused | — | — | — |
| middle-click | refused, no window | refused | **new window on example.com or the sink** | refused |
| Ctrl-click, Shift-click | refused, no window | refused | **new window** | refused |
| `target=_blank` click | refused, no window | refused | **new window** | refused |
| `window.open(…)` | refused, no window | refused | **new window** | refused |
| right-click on a link | menu suppressed | suppressed | suppressed | **native menu** |
| context-menu key on a link | menu suppressed | suppressed | suppressed | **native menu** |
| menu "Open link in new window" | (no menu) | — | — | refused by `on_new_window` |

- **Origin.** The release page origin is `http://tauri.localhost/`. In `cargo tauri dev` the CLI serves `ui/` itself
  at `http://127.0.0.1:1430/` and passes it in as the dev URL. That URL was allowed, and
  `location.href = 'https://example.com/?via=devhref'` was refused there too.
- **Two guards at once.** With the menu guard removed, the native link menu offered "Open link in new window",
  "Save link as", "Copy link" and "More tools". "Open link in new window", clicked with the OS mouse, was refused
  by `on_new_window`: `new window refused: https://example.com/?via=menu`, and no new target appeared.
- **Selection menu.** In the guarded build, on a selection of plain text that reads `https://example.com/…`, the
  native menu showed Copy, Copy link to highlight, Print and More tools. It showed no item that opens a URL.
- **Final source.** After the runs above, the dev URL moved from `debug_assertions` to `cfg(dev)`. A new release
  build of the final source was run through the same matrix (14:46 to 14:48 UTC). Every attempt was refused, as in
  the first guarded run.
- **Red-run log lines.** In the `nonew` run the log still printed "new window refused", because the mutation kept
  the log line and changed only the answer. The new targets are the evidence that windows opened.

## Residuals and findings

- **Request sent: a refused navigation still sends its request.** In the guarded build the sink got `GET /href`,
  `GET /assign` and `GET /click` after `on_navigation` refused them. The page did not load: no favicon fetch, and
  the page stayed on the app. A refused new window sent nothing. So a navigation the page starts can still reach a
  server once, carrying whatever is in its URL. This confirms the plugin experiment on the main webview. To stop
  the request, a WebView2 `WebResourceRequested` filter would have to answer every foreign document request. That
  is not done here: it is a follow-up.
- **Unread submenu: the "More tools" submenu of the selection menu was not read.** The submenu closed when the cursor moved. It
  is reached only on a selection outside a link. If it has to be closed off, suppress the menu everywhere (copy
  stays on Ctrl+C), or filter the items in WebView2's `ContextMenuRequested` (a direct `webview2-com` dependency).
- **Linux strip: the Linux `strip` window is not guarded.** It is a second webview with the same commands, built in
  `strip/linux.rs` `open`. It is a follow-up: it cannot be proven on Windows.
- **Text selection.** The page sets `user-select: none`. Text can be selected, and the menu offers Copy, only where
  the UI allows it: the Chronicon body, the remote-view URLs, and the mailbox body on its branch.
- **Proven on Windows only.** macOS and Linux load `tauri://localhost`: Tauri forms it in `manager/mod.rs`
  `tauri_protocol_url` and `get_app_url` (tauri 2.12.1, lines 336 to 360 and 790 to 800). `app_origin` follows the
  same rule, but its test compares a literal to itself, so a wrong origin would show only as a blank window at
  launch. The `strip/linux.rs` edit was not compiled here; the Ubuntu job of `check.yml` is its first compile.
  Launch the app once on macOS and on Linux before a release.
- **Dev URL.** It is allowed under `cfg(dev)`, the cfg tauri-build sets and the one Tauri loads the dev URL under,
  not under `debug_assertions`.

## Re-running it

```sh
cargo tauri build --no-bundle --config '{"identifier":"com.arylmera.administratum.probe"}'
node tools/webguard_probe.mjs launch src-tauri/target/release/administratum.exe   # leave running
node tools/webguard_probe.mjs inject
node tools/webguard_probe.mjs input 'middle ex' middle
node tools/webguard_probe.mjs eval "location.href='https://example.com/?via=href'"
node tools/webguard_probe.mjs state
```

Paths are relative to the repo root. A refusal shows the page still on `http://tauri.localhost/`, no new target
and a `webguard` line in `%APPDATA%\com.arylmera.administratum.probe\administratum.log`.
