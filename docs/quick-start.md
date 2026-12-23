# Halo quick start

For custom game panels follow [Field station](../examples/hud-gallery/main.js).
Create one ordinary Halo window and attach `createHudSurface` from
`@rb/halo/presentation/surface` by key. Call `prepare()` before
`renderHudFrame` and `afterHud()` immediately afterwards. The content
texture inherits the window pose. Leave spatial placement to the HUD sphere.
Use `hudKit(frame)` from `@rb/halo/presentation/kit` in the draw callback.
Give each control a stable ID. Call `invalidate()` on external state changes
or supply a revision counter. Call `dispose()` when removing the panel.
The scene must provide all game actions without DOM overlays, CSS or SVG.

Halo is plain JavaScript ES modules. Use Node.js 24 and npm 11 for the
repository tooling. The included browser example uses local installed dependencies.

## Run from a clean checkout

```sh
git clone https://github.com/Rick-Boardman/vr-halo.git
cd vr-halo
npm ci
npm start
```

Visit http://127.0.0.1:8080/examples/chat-panel/.
The server binds to loopback only. Stop it with Ctrl+C. Open the example's
[index.html](../examples/chat-panel/index.html) for the complete import map and
[main.js](../examples/chat-panel/main.js) for the complete working application.

The example builds a lit scene, creates a HUD chat panel using a local fake
transport, renders it through Halo's frame loop, and exposes the panel for
inspection. It sends nothing to a server. Replace the fake transport with an
application-owned transport when integrating a real service.

TABLE ONE is one window. The line you type is a field in its footer, not a
second window. HELP opens on the right with keyboard and mouse navigation.
Narrow viewports stack the panels. Click the footer to type, press Enter to
send, and Escape or click away to return to scene navigation. Text-editing
keys are consumed by the focused editor. Clicking and dragging the world
releases the field and looks around on that first drag. A successful send
clears the field and keeps it focused for the next message. Failed sends keep
the draft, and a delayed send never clears text edited while waiting.

## Install a versioned package in another application

```sh
npm install three@0.185.1 troika-three-text@0.52.4 github:Rick-Boardman/vr-halo#v0.3.48
```

Import the bootstrap from `@rb/halo` and the chat panel from `@rb/halo/ui`.
A bundler can resolve these package imports. For browser-native ESM, use an import
map like the included example, adapting the module roots to your host. Map
`three` and all Troika transitive imports to a single compatible installation.
Three.js 0.185's `build/three.module.js` imports `./three.core.js` beside it, so
serve the whole `build/` directory, not the one file. Halo's peer is exactly
`three` 0.185.1 (that peer landed in v0.3.0 and is unchanged in v0.3.48);
[migration notes](runtime-contracts.md#threejs-01851-peer-v030)
list what consumers on 0.160 change. Release tarballs exist through v0.3.1;
v0.3.48 is the git tag above.

Copy Halo's asset directory and its accompanying font licenses together when
self-hosting modules. Serve JavaScript with a JavaScript MIME type.

## Validate

```sh
npm run build
npx playwright install chromium
npm run test:browser
npm run audit:release
```

The browser check creates an actual WebGL context and saves a screenshot under
`dist/shots/`. `npm run test:browser` runs the chat panel, the settings window,
the path-camera mount, and an emulated Quest 3 session
(`scripts/look-at-emulated-headset.mjs`, Immersive Web Emulator). The path-camera
script also forces `renderer.xr.isPresenting` with no XR session or controllers.
Headless software rendering and the emulator leave physical headset behavior
unproven. Check physical-device input, text entry, and XR presentation on the
devices you support. Immersive WebXR requires a secure context and compatible
hardware.

## Developer and AI-agent boundaries

Read [AGENTS.md](../AGENTS.md) before extending the library. Inspect actual
exports and option documentation rather than inventing APIs. Reuse shared
runtime and graph primitives, keep application policy in the application,
and report the checks you actually ran. Public hosted URLs may track a moving
release; use a tagged package for reproducible applications.

### Optional HUD list appearance tokens

After creating a window, call `hudSystem.setWindowAppearanceTokens(key, tokens)`
to style its native body and list chrome. Set `tokens` to `null` to return to
standalone defaults; the window's background is controlled separately.
Use opaque numeric RGB colors for `surface`, `text`, `row`, `selectedRow`,
`field`, `fieldText`, `accent`, `accentText`, `track`, and `thumb`. Pass a
complete palette. This opt-in retains the source rows and actions and adjusts
their displayed colors for contrast. Use high-contrast palette pairs.

Tokens may also specify `fieldBorder` and `focus` for button outlines;
`selection`, `selectionOpacity`, `selectionText`, and `caret` for text editing;
and `disabledField`, `disabledText`, `hotbarFill`, and `hotbarActive` for
controls. Themed controls keep their layout and pointer targets.

## Optional app usage timer

Import `createUsageSession` from `@rb/halo/usage-session`. It runs without Three.js or a renderer, including HTML/SVG apps. It sends nothing unless the application supplies a transport; there is no default endpoint or browser identifier. Use an import-map entry pointing to `src/usage-session.js` with browser-native modules.

```js
const session = createUsageSession({ app: 'example', send: trustedReport });
session.start('solo'); // call when the game begins, not when the lobby opens
// session.setXrSession(activeSession) when immersive rendering actually attaches
// session.pause() / session.resume() for application state
// session.dispose() on teardown
```

A transport receives an anonymous page-session ID, app, start flag, mode and cumulative active milliseconds. It should upsert cumulative snapshots, not sum them. For input-driven tools set `idleMs`, then call `pulse()` for actual user interaction; don't attach it to rendering, data refresh, or automatic demo loads. Background pages and unfocused immersive sessions do not accrue time. Use one session per app open; this does not measure unique people. Pausing and resuming multiple rounds adds active intervals to that same session. The host is responsible for tenant attribution, data policy and the opt-in transport.
