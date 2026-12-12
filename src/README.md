# Halo Runtime

## Spatial batches

Import `spatialBatches` from `@rb/halo/src/spatial-batches.js`. Call
`spatialBatches(placements, { size: 64 })` once for static objects with
finite x and z coordinates. Supply x and z accessors for custom rows.
Each occupied cell holds the original items in input order. Its
`intersects(x, z, radius)` includes touching edges. Test individual
placements inside those cells for exact distances. Include object bounds
in the query radius when needed. Rebuild when positions change. The app
owns meshes and disposal.

Shared WebXR + desktop + mobile runtime library for the canonical scene rig, HUD,
navigation, and XR plumbing for browser applications.

This directory is shared library code, not a standalone app surface. Validate it
through the narrowest live app harness that exercises a change (for example
`examples/chat-panel/`), on a fresh browser origin, whenever behavior is
browser-facing.

> **New project?** Start from
> [`../docs/quick-start.md`](../docs/quick-start.md).
> Do not re-create a renderer, camera, navigation, HUD, picker, or XR wiring —
> Halo already owns them.

## Goals

- Works in Quest (WebXR), desktop, and mobile from one codebase.
- WebGL-native visible UI with no DOM/CSS overlays or browser dialogs. Editable HUD text uses an invisible DOM endpoint only when a supporting immersive browser requires it to invoke the native system keyboard.
- Stable VR controller interaction (ray → window on the HUD sphere → UV → layout coords).
- Draggable HUD windows, buttons, and text rendering.

## Source of Truth (Do Not Change Without Discussion)

These documents are authoritative for how the HUD and navigation work. Do not
change their described behavior without discussing it with the repo owner.

- [`../docs/runtime-contracts.md`](../docs/runtime-contracts.md)
- [`../AGENTS.md`](../AGENTS.md) — extraction goals
  and the ongoing runtime-extraction process.

## Run

Serve the repo over HTTP(S) (WebXR requires a secure context), then open a
consuming harness, for example:

- `examples/chat-panel/` — Halo scene + HUD showcase
- `Lattice's graph example` — graph app (Halo via Lattice)

## Public API

### Preferred entrypoint

The canonical entrypoint for a scene is `createSceneHudBootstrap(...)` plus
`renderHudFrame(...)` (or `startAnimationLoop(...)`).

```js
import * as THREE from "three";
import {
  createSceneHudBootstrap,
  renderHudFrame,
  startAnimationLoop,
} from "./core.js";

const canvas = document.getElementById("c");

const { renderer, scene, camera, hudSystem, navigation } =
  createSceneHudBootstrap({
    THREE,
    canvas,
    buildWorld: ({ scene }) => {
      const worldPickables = [];
      // Add lights and world meshes here.
      // Return the world-space objects that should participate in hover/raycasting.
      return worldPickables;
    },
    hudOptions: { uiPreset: "minimal" },
    isTyping: () => false,
  });

startAnimationLoop({
  renderer,
  THREE,
  maxDelta: 0.05,
  onFrame: ({ dt }) =>
    renderHudFrame({ renderer, scene, camera, dt, hudSystem, navigation }),
});
```

`createSceneHudBootstrap(...)` returns `renderer`, `scene`, `camera`, `rig`
(`player` / `playerYaw` / `playerPitch` / `playerRoll` / `head`), `look`,
`controllers` (`ray0`, `ray1`, `grip0`, `grip1`), `hudSystem`, `navigation`,
`worldRaycastTargets`, `quality` (`null` when `qualityCalibration: false`),
`setWorldControlsEnabled(enabled)`, and `getWorldControlsEnabled()`.
Remote logging is an option consumed by navigation.

This keeps every app aligned on:

- canonical rig + controller parenting
- `vrAnchor: playerPitch`
- shared HUD-first world-control gating
- shared WebXR frame ordering and debug-overlay rendering

### Namespace barrels

Use the narrowest namespace that fits the app; do not reach back into individual
runtime modules.

- [core.js](./core.js) — `createSceneHudBootstrap`, `createHudSystem`,
  `createQualityCalibration`, `tickQualityCalibrations`, `wireSceneSelection`,
  `renderHudFrame`, `startAnimationLoop`.
- [navigation/index.js](./navigation/index.js) — `createSceneNavigation`,
  `createSceneRig`, `createIsoNavigation`, `createFlatSceneViewportControls`,
  `wireSceneSelection`.
- [tiles/index.js](./tiles/index.js) — `createTileBoard`, `createTileCellPicker`,
  `createDiamondGrid`, `createHexGrid`, `createTilePainter`.
- [xr/index.js](./xr/index.js) — `createXrControllers`,
  `createVRPointerHighlight`, `VRButton`.
- [xr/quest3-diagnostic.js](./xr/quest3-diagnostic.js) — Quest controller
  diagnostics and the shared console API installer for XR harnesses.
- [ui/index.js](./ui/index.js) — runtime UI shells, overlays, and input routing.
- [ui/input-router.js](./ui/input-router.js) — shared UI input routing for pointer
  or XR controller event dispatch.
- [ui/editor/index.js](./ui/editor/index.js) — the Troika-backed HUD text editor and WebXR system-keyboard bridge. See [`../SYSTEM-KEYBOARD.md`](../SYSTEM-KEYBOARD.md).
- [input/index.js](./input/index.js) — device input normalization (keys, XR sticks
  and buttons, VR hands, phone orientation) and `createInputMapping`. See
  [Device input](#device-input).
- [curve-surface.js](./curve-surface.js) — edge-pair ribbons, curve-sampled strip geometry and
  horizontal curve-normal helpers reused by road/track scene assembly.
- [hud.js](./hud.js) — HUD namespace / compatibility surface.

> Graph scenes, graph mesh building, and Mermaid layout are **not** in Halo —
> they live in Lattice (`https://github.com/Rick-Boardman/vr-lattice`). Racing/vehicle helpers live in
> the owning app (for example Gravacrest `runtime/`), built on Halo primitives
> such as `curve-surface.js`.

## Edge-pair road ribbons (v0.3.1)

```js
import { buildRibbonSurfaceGeometry } from "@rb/halo/curve-surface";

const geometry = buildRibbonSurfaceGeometry([
  { leftPoint: { x: -2, y: 0, z: 0 }, rightPoint: { x: 2, y: 0, z: 0 } },
  { leftPoint: { x: -2, y: 1, z: -5 }, rightPoint: { x: 2, y: 1, z: -5 } },
], { uvScale: 4 });
// Attach geometry to your mesh; call geometry.dispose() when removing it.
```

The helper returns indexed `BufferGeometry` with position, computed normal and
UV attributes. It accepts finite `{ x, y, z }` left/right points, leaves them
unchanged, and requires two pairs for an open strip (the default). With
`{ closed: true }`, provide at least three pairs; it joins the last to the first,
duplicating the first pair for the UV seam. A repeated final pair is also accepted.
U advances uniformly by pair index from 0 to `uvScale` (default 1), and V is 0
on the named left edge and 1 on the named right. Normals at the duplicated seam
are computed separately for its two ends.

Every triangle's winding and all vertex normals face positive Y for either travel
direction or left/right naming, including slopes. Degenerate or vertical triangles
with zero XZ projected area throw `RangeError`; malformed/nonfinite coordinates
or options throw `TypeError`. Geometry is checked after Float32 conversion;
coordinates too extreme to compute finite upward Float32 normals throw `RangeError`.
The caller owns sampling, intersections, widths and course policy. This geometry
behaves identically on desktop, touch and XR; it adds no input or device behavior.
`buildRoadSurfaceGeometry` retains its existing closed-curve contract and winding.

## Runtime HUD windows (no visible DOM overlays)

Scenes add their own HUD windows at runtime; they render inside the WebGL surface
and work on desktop, touch, and in VR.

```js
hudSystem.createWindow("details", {
  title: "DETAILS",
  x: 16,
  y: 320,
  w: 520,
  h: 320,
});

hudSystem.setWindowLines(
  "details",
  [
    { text: "Hello", color: 0xdde3ea },
    { text: "This is a custom window.", color: 0x9ec2ff },
  ],
  { scrollMode: "top" },
);
```

`placeWindowContent(group, key)` attaches custom content to a native window's
placement in desktop and XR. Add the group to `hud.plane`, then call the method
after each HUD update. Children use window-local pixels (+x right, -y down);
their z offsets are metres. Text font sizes and quad sizes use pixels. The
group follows panel moves, resize, depth and collapse without a second sphere
implementation. The caller owns and disposes its group and resources.

`projectWorldPointToHud(worldPoint)` returns `{x, y}` in layout pixels (or null
for an invalid/degenerate point). In XR it converts through the HUD root's
current rig/mount transform and inverts the sphere's yaw/pitch mapping; it does
not project through the flat browser canvas. Use it for spatial inspectors.

`hudSystem` methods include `createWindow(key, layout)`,
`setWindowLines(key, entries, opts)`, `setWindowHidden(key, hidden)`,
`bringToFront(key)`, `isClientPointOverUi(clientX, clientY)`,
`handleResize()`, `loadWindowSkinTextures(basePath)`,
`applyWindowSkin(key, textures, opts)`,
`applyWindowSkinToWindows(keys, textures, opts)`, and the read-only
`getVrYawPerScreen()`, `getVrPitchPerScreen()` (angular size of the VR surface,
radians), `getDragWindowKey()` (window being dragged, or `null`), and
`getXrFocusDistance()` (metres in front of the shown panels). Entry `color`
is a packed hex integer.

To 9-slice frames, title strips, and matching tooltip/scrollbar/hotbar chrome,
see [`../HUD-WINDOW-SKINNING.md`](../HUD-WINDOW-SKINNING.md). Apps supply
textures and window keys; Halo owns meshes, layout, and VR hit-testing.
`applyWindowSkinToWindows` also skins the Enter VR / Exit VR window (`xr`)
whenever that window exists, and grows it so the frame fits.
`applyWindowSkin` does not.

> Reserved window keys: `status` (built-in STATUS window) and `chat` (the
> default preset's System Log window). Leave those keys to Halo.

### Path-locked camera (VR)

Halo's VR placement keeps the HUD sphere still in the VR anchor's frame and lets
the headset look around it. The sphere is separate from the world. While a headset
is presenting, HUD materials skip the depth test and write no depth, so a nearer
mesh leaves a panel visible, and a controller ray that hits a panel belongs to
that panel. `getXrFocusDistance()` is the distance in front of the shown panels,
for placing scene content. `setXrSceneRayTest` remains only as a
[legacy API](../docs/runtime-contracts.md#legacy-api): registering it leaves
drawing and hit priority unchanged. When the application locks the camera to a path (a
road, a rail, a scripted track), the picture turns away from that sphere. Two
optional helpers from `@rb/halo/hud` (source: [hud-path-camera.js](./hud-path-camera.js))
turn the sphere with the look and hold windows beside it:

```js
import * as THREE from "three";
import {
  createHudPathCameraMount,
  createHudPathCameraPanels,
  HUD_PATH_CAMERA_SIDE_YAW_RAD,
} from "@rb/halo/hud";

const hudMount = createHudPathCameraMount({ THREE, renderer, hud: hudSystem.hud });
const hudPanels = createHudPathCameraPanels({
  hudSystem,
  columns: [
    { yaw: -HUD_PATH_CAMERA_SIDE_YAW_RAD, keys: ["race", "help"] },
    { yaw: HUD_PATH_CAMERA_SIDE_YAW_RAD, keys: ["settings"], showKeys: ["xr"] },
  ],
});

// Every frame, after the app has posed its rig for the path:
if (hudMount.update({ yaw: lookYaw, pitch: lookPitch })) hudPanels.place();
// On teardown:
hudMount.dispose();
```

Coordinate contract:

- The mount is a `Group` between Halo's VR anchor and `hud.root`:
  anchor → mount (yaw about +Y, then pitch about +X, pivoting on
  `hud.root.position`) → `hud.root`. `yaw`/`pitch` are radians in the anchor's
  frame; positive yaw turns toward −X (Three.js right-hand rule), positive pitch up.
- `hud.root.rotation` stays (0, 0, 0) and `hud.root.position` stays the head
  point Halo captured, so layout pixels map to root-local sphere coordinates
  exactly as without a mount, and saved layouts keep their meaning.
- Picking reads `hud.root.matrixWorld`, which includes the mount. `update`
  refreshes the mount's world matrix and its ancestors' so a ray cast in the same
  frame matches what is drawn.
- `update` acts only while `renderer.xr.isPresenting`. Otherwise it gives the
  root back to its anchor and returns `false`; Halo then owns desktop placement
  unchanged. `release()` does that on demand; `dispose()` also detaches the mount.
- Panel columns are a yaw off the sphere centre, in layout pixels
  `x = layoutW · (0.5 + yaw / getVrYawPerScreen())`, the inverse of the VR
  pointer's mapping. In layout pixels +x is screen-right, so a positive column
  `yaw` is to the right. `place({ pitch })` moves the stacks' vertical centre off
  the sphere centre; pass `0` when the mount already aims at the look pitch.
  Changed coordinates request a render on the next HUD update; unchanged
  placement leaves the HUD clean.
- A hidden window (Halo parks it at `y < -1000`) is never moved, so its restore
  point survives; `showKeys` are placed even when parked (for Enter/Exit VR).
  A window being dragged is left alone, and once dropped it keeps its spot
  until `hudPanels.reset()`. Open windows no column names join the column with
  the fewest windows unless `placeOthers: false`.

Which windows go in which column, clearance for the road or track, and any
preferred layout stay in the application.

### Chat panel

`createHudChatPanel(...)` (from [`ui/index.js`](./ui/index.js)) is one transcript
window with a single-line Troika field in its footer, built on the window API
above. It owns the drawing and NOT the service: an app hands in a transport
and Halo shows whatever it says.

```js
import { createHudChatPanel } from "./ui/index.js";

const panel = createHudChatPanel({
  hudSystem,
  renderer,
  title: "TABLE ONE",
  x: 24,
  y: 380,
  transport: {
    subscribe: (listener) => session.subscribe(listener), // -> unsubscribe
    send: (text) => session.send(text),
    nameFor: (userId) => people.nameFor(userId),
  },
});

panel.toggle();
```

Pass `isTyping: () => panel?.isTyping() ?? false` to the scene bootstrap when
wiring a panel after scene creation. The chat panel exposes its editor's focus
state; closing the panel releases focus. The focused HUD editor handles accepted
keyboard events in capture phase and stops them before scene listeners, while
desktop paste retains its browser default.

The transport contract in full is at the top of
[`ui/chat-panel.js`](./ui/chat-panel.js). A message is
`{ id, authorUserId, body, createdAt }` and a view is
`{ messages, status?, watching?, hasMore? }` — the shape a headless chat client
already emits, so an app usually passes its session straight through. Bodies
are drawn as TEXT: no markdown, no links that resolve, no images, because a
panel floating in somebody's field of view is the last place to render whatever
a stranger typed.

`examples/chat-panel/` is a runnable page with a fake transport, and
`scripts/look-at-chat-panel.mjs` drives it headlessly and saves a screenshot.

### Form controls and the settings window

`createHudFormController(...)` (from [`ui/index.js`](./ui/index.js), module
[`hud-form-controls.js`](./hud-form-controls.js)) lays out, hit-tests and paints
rows of WebGL form controls on a 2D canvas: `status`, `dropdown`, `number`,
`checkbox`, `slider` and `button`. Each row reads its value through a callback
and reports changes through one (`onSelect`, `onCommit`, `onToggle`, `onInput`,
`onPress`); it holds no Three.js objects or listeners. Coordinates are window
pixels, origin top-left; a press outside the window's width and height is
ignored. `contentHeight(width, extra)` is the height the rows need, and
`slidingKey` names the slider holding a pressed pointer. `layoutFormRows`,
`contains`, `sanitizeNumberText` and `DEFAULT_FORM_PALETTE` are exported beside it.

`createHudSettingsWindow(...)` ([`hud-settings-window.js`](./hud-settings-window.js))
paints those controls on the HUD `settings` window: Quality (Low/Medium/High
dropdown), Ratio (pixel-ratio number field), Automatic, Volume, Mute, the app's
`extraRows`, and Calibrate again. Quality and sound reach the app only through
the injected `quality` and `audio` callbacks; `settingsCallbacksFromCalibration`
builds both from a `createQualityCalibration` instance such as the bootstrap's
`quality`.

```js
import { createHudSettingsWindow, settingsCallbacksFromCalibration } from "./ui/index.js";

const settings = createHudSettingsWindow({
  THREE,
  hudSystem,
  renderer,
  ...settingsCallbacksFromCalibration(quality), // or your own { quality, audio }
  palette: { accent: "#e8c97a" },               // optional colour overrides
  extraRows: [{ kind: "checkbox", key: "extreme", label: "Extreme crashes",
    checked: () => extreme, onToggle: (next) => saveExtreme(next) }],
  notes: () => ["Saved on this device."],
});

// Each frame: sample input before the HUD update, paint after it.
settings.prepare();
renderHudFrame({ renderer, scene, camera, dt, hudSystem, navigation });
settings.afterHud();
```

For opt-in Light/Dark appearance, use `createHudAppearancePreference()` and
apply its current mode immediately, then subscribe to later changes. It
defaults to System, observes OS changes, and can migrate older host storage
keys. For existing Settings, add `createHudAppearanceFormRow(preference)` to
`extraRows`, or put `createHudAppearanceSettingsRows(preference)` into an
existing native line-based panel. If there is no Settings panel, use
`installHudAppearanceSettings(hudSystem, { preference })` and wire the host's
Settings launcher to `toggle()`. It opens only on demand. Passing a
`keyboardShortcutTarget` enables Alt+Shift+S; Escape closes when the Settings
radio group is focused. Dispose the shell, the host subscription, and the
preference when tearing down the application.

On desktop, double-click an ordinary panel's title bar to collapse it or
restore its body. This is independent of the minimize button. For editable
titles, pass `onTitleDoubleClick` to handle rename, or set `titleEditable: true`
when the host already handles the gesture. Set
`collapseOnTitleDoubleClick: false` to opt out. A drag or a click on a title
bar button does not trigger the title-bar gesture.
For automatic frame defaults on a layout pass, call `win.setLayoutCollapsed(value)`
instead of assigning `win.collapsed` directly. It preserves a user's title-bar
or minimize choice. Explicit host actions can still call `win.setCollapsed(value)`;
`win.resetUserCollapsedChoice()` re-enables layout defaults when intentionally
resetting the panel's placement.

Desktop mouse and touch arrive through `hud.pointer`, the XR controller ray
through `hud.vrPointer`. `prepare()` keeps the press edge and `afterHud()` reads
the position the HUD update just refreshed. A press reaches the controls only
when the HUD gave it to this window: inside its visible rectangle, first in the
HUD's window hit order (a window raised over it, or an open context menu, takes
the press), and in XR on a ray with `vrPointer.active` hitting this window
(`vrPointer.windowKey`). A slider being dragged keeps the pointer until release;
a press elsewhere closes an open list and commits typing. The window raises its
`minH` (and `h`) to the height its rows and notes need, so a resize cannot hide
a control. The number field takes desktop keys in capture phase
and, in a session that reports `isSystemKeyboardSupported`, opens the Quest
system keyboard through `webxr-system-keyboard.js`. Pass
`isTyping: () => settings.isTyping()` to the scene bootstrap so typing does not
walk. The window clears the `settings` window's own text lines (the bootstrap's
calibration writes them) and hides its scroll chrome. `dispose()` removes the
key listener, closes the system keyboard, and frees the mesh, material,
geometry and canvas texture. Palette, presets, game modes, asset quality and
persistence stay in the app. `examples/settings-window/` is a runnable page and
`scripts/look-at-settings-window.mjs` drives it with mouse, keyboard and touch.

## Device input

`@rb/halo/input` (source: [input/](./input/)) turns devices into named axes and
actions. It imports no Three.js. It was extracted from Garbage Can Race's input
and phone-tilt code after that game's permission fix; the ride numbers below are
that game's, shown as configuration.

```js
import { createInputMapping, createOrientationInput, handsAxes, stickFromSources } from "@rb/halo/input";

const map = createInputMapping({
  axes: {
    steer: {
      keys: { negative: ["A"], positive: ["D"] },
      stick: { axis: "x", deadzone: 0.18 },
      hands: { axis: "split", scale: 1 / 0.22, deadzone: 0.08 },
      orientation: { axis: "roll", scale: 1 / 24, deadzone: 0.07 },
    },
    throttle: {
      keys: { negative: ["S"], positive: ["W", "Shift"] },
      stick: { axis: "y", invert: true, deadzone: 0.18 },
      hands: { axis: "drop", offset: -0.32, scale: 1 / 0.28, deadzone: 0.06 },
      orientation: { axis: "pitch", scale: 1 / 22, deadzone: 0.07 },
    },
  },
  actions: { jump: { keys: [" ", "Space"], buttons: [4] } },
  // Desktop: a held key beats a stray orientation event. On a phone, list
  // "orientation" without yieldTo so tilt wins even while a key is down.
  precedence: ["hands", { source: "orientation", yieldTo: ["keys"] }, "keys"],
});

const tilt = createOrientationInput({ win: window, status: { get: getLine, set: setLine } });
tilt.bindGestures(window, { when: () => coarsePointer });

// Each frame:
const { axes, actions, source } = map.read({
  keys: navigation.keysDown,
  hands: presenting ? handsAxes({ leftY, rightY, headY }) : null,
  stick: presenting ? stickFromSources(session.inputSources, "left", poseX, stickLocks) : null,
  orientation: tilt.axes,
  sources: session?.inputSources,
});
```

- Devices: `keys` is the held-key Set (`navigation.keysDown`) or a record.
  `stick` is `{ x, y }` raw from `stickFromSources` (WebXR: stick forward is
  negative y; Quest sticks on axes 0,1 or 2,3 are found and locked per gamepad
  in the `WeakMap` you keep). `hands` is `handsAxes()`: `split` (left hand
  higher is positive) and `drop` (hands' midpoint below the head, metres).
  `orientation` is `createOrientationInput().axes`: `roll` (right screen edge
  down) and `pitch` (top tipped away), degrees, from the gravity vector in
  screen axes, so landscape and past-upright holds do not flip.
- Mapping: each axis is `((value + offset) * scale)`, negated by `invert`,
  clamped to `[min, max]` (default ±1), then zero inside `deadzone`. Keys are
  -1/0/+1 before that. One device supplies every axis in a frame: the first in
  `precedence` that is present, skipping an entry while a device in its
  `yieldTo` is active (non-zero). `source` says which, or `null`. Actions read
  keys and gamepad buttons from every device. An unknown device, axis or
  action field throws.
- Calibration: `createOrientationInput({ calibrate })` takes the first reading
  after `enable` or `resetNeutral()` as zero for the named axes; default pitch
  only (level is level for roll).
- Cleanup: `dispose()` removes the orientation and gesture listeners and the
  quiet-sensor timer, and takes its own status note down. The mapping and the
  other adapters hold no listeners.
- What stays in the game: what an axis means (steer, acceleration, ejection,
  on-foot rules), sensitivity numbers, response curves and when tilt is wanted.

Device limits, each shown to the player through `status` and logged with the
greppable prefix `[halo:orientation]` (override with `logPrefix`):

- Permission is asked only from an activating gesture: `bindGestures` listens
  to `touchend`, `click` and a non-mouse `pointerup`. iOS rejects
  `DeviceOrientationEvent.requestPermission` from a touch `pointerdown`.
- Over plain http (`isSecureContext` false) it never asks and says https is
  needed. A browser without `DeviceOrientationEvent` is reported as unsupported.
- A refused permission is shown and never asked again; the browser keeps that
  answer until the player changes the site setting and reloads. A thrown
  permission error (usually `NotAllowedError`) is shown and asked again only
  on the next gesture, never by a timer.
- Android Chrome needs no permission, but a sensor that sends nothing within
  `quietMs` (2 s) is reported; a late reading takes that note down again. A
  status line someone else wrote meanwhile is left alone.
- Wording is `ORIENTATION_MESSAGES`, one or two lines each; pass `messages`
  to name the game's fallback control.
- Verified with simulated window, sensor and permission objects in
  `tests/input.test.mjs`. Not verified here on a physical iPhone, Android phone
  or Quest.

## World-object picking

Use `wireSceneSelection(...)` instead of a custom raycaster. It unifies desktop
click (with pointer-up fallback), touch, and XR controller-ray picking. The app
supplies only the domain interpretation:

```js
import { wireSceneSelection } from "./core.js";

wireSceneSelection({
  THREE,
  renderer,
  camera,
  hudSystem,
  controllerRays: [controllers.ray0, controllers.ray1],
  pickFromClientPoint: (clientX, clientY) => /* domain object id */,
  pickHitFromRay: (origin, dir) => /* { id, distance, point } */,
  onSelect: (id) => {/* ... */},
  onHover: (id) => {/* ... */},
});
```

Desktop UI occlusion is read from `hudSystem.isClientPointOverUi`. The XR pointer
uses `hudSystem.isPointOverUi`. `renderer` and `camera` are required.

## Advanced / manual integration

Low-level exports like `createHudSystem(...)` and `createSceneNavigation(...)`
remain available for specialized harnesses, but the bootstrap is the preferred
path. If you wire things manually, keep the same contracts:

- parent XR controllers under the rig pitch node
- pass `controllers` and `vrAnchor: playerPitch` into `createHudSystem(...)`
- keep look state quaternion-authoritative
- preserve the canonical frame ordering or reuse `renderHudFrame(...)`

Prefer bootstrap unless a harness has a documented reason to diverge.

## Troika Text Contract

Shared HUD text is Troika-backed through `hud-troika-text-runtime.js` and the
direct Text wrappers under `ui/`. The shared font contract is:

- primary font: `assets/inter-latin-400-normal.woff`
- unicode fallback data: `assets/unicode-fonts/`
- exported font tokens: `hud-text-style.js`

Keep those assets same-origin. Shared runtime HUD text should not depend on
jsDelivr for initial font loading or unicode fallback resolution.

Whitespace-only strings must be normalized to the empty string before syncing
explicit-font Troika text. Earlier integrations encountered the worker error
`Cannot destructure property 'ascender' of 'he' as it is undefined.`

Validate shared font-path changes in a live shared harness such as
`Lattice's graph example`, then recheck any other affected runtime surface.

## Debug Mode (VR)

To diagnose VR picking issues in-headset (Quest), enable **Debug Mode** from the
HUD-rendered button panel:

- Enter VR, then click `DEBUG: OFF` under `EXIT VR` to toggle `DEBUG: ON`.
- While enabled, all HUD collider meshes render transparent yellow, and the XR
  status text shows the active drag window key and rect `(x, y, w, h)`.

Implementation is isolated in [hud-debug.js](./hud-debug.js) and wired into
[hud.js](./hud.js).

## Quality

From the shared library root:

- `npm test` checks the system-keyboard bridge with simulated DOM/session objects,
  and device input (`tests/input.test.mjs`) with a simulated window and sensor.
- `npm run build` validates imports, package exports, and the unit tests.
- `npm run test:browser` exercises the included WebGL chat and settings-window
  examples, the path-camera mount on desktop and in simulated XR
  (`scripts/look-at-path-camera.mjs`), and an emulated headset session
  (`scripts/look-at-emulated-headset.mjs`).
- `npm run audit:release` checks the candidate files and local documentation links.

Use a fresh-origin browser smoke check on the smallest affected harness whenever
a runtime change affects live browser behavior. Remote diagnostics are opt-in:
shared code does not hardcode a collector URL; pass `remoteLogUrl` into
`createSceneHudBootstrap(...)` or supply `?logUrl=https://...` /
`?remoteLogUrl=https://...` at runtime.
