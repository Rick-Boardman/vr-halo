# Halo

For moving subjects see [vehicle and camera controls](docs/navigation.md).
Import `vehicleProfile`, `createPedals`, `createSubjectFollow`,
`createChaseReturn` and `turnToward` from `@rb/halo/controls`. These
helpers provide intent and framing. The game supplies speed, physics and
the subject pose. Never recenter a tracked headset.

Choose a profile for each scene. For a readable 3D graph or a stationary HUD
example use `createSceneHudBootstrap({ THREE, canvas, profile: "upright" })`.
Left drag looks with pitch limits, right drag pans across the view, and
wheel or pinch moves along the view direction. Home restores the starting
pose or calls `navigationOptions.reset`. Set `rightDragPan: false` or
`zoomEnabled: false` in navigationOptions when a tool owns that gesture.
Help follows these options. Spatial and flight profiles retain free rotation
and can opt into wheel travel. Use surface adapters for documents, boards,
vehicles and walking. Unprofiled legacy rigs keep their bindings.

For stepwise navigation import `gridMotion` from `@rb/halo/src/navigation/grid-step.js`.
Initialize with integer `x`, `z`, clockwise quarter turns in `facing` and a
`duration` in seconds (zero for instant moves). Call `step(1,0,allow)` for
forward or `step(0,1)` for right. Negative values reverse those actions.
The game supplies `allow(from,to)` for movement. On success use `cell` for
game events and `sample(dt)` for camera x, z and yaw. While busy, steps
return false. Free movement and headset look remain independent.

For custom maps enable `zoom: true` on `createKeyboardTravel` to read W/S and X through `readZoom()`, A/D and T/G through `read()`. Call `stopZoom()` on wheel input or reaching the limit. By default, `createKeyboardTravel` in `@rb/halo/src/input/travel.js` reads normalized WASD, doubles speed with either Shift and clears on blur. Call `read()` for chart axes, `pan(camera,target,distance)` for ground movement and `dispose()` on teardown. `travelPace(keys)` reads the same modifier for custom movement. Free-flight rigs retain their configured fast multiplier.

`openFeedback(options)` from `@rb/halo/src/ui/feedback.js` opens a canvas form with a tap keyboard, dictation and a receipt. Any site chooses where its feedback goes, with `configureFeedback(options)` in code or attributes on the body:

| Option | Body attribute | Default |
| --- | --- | --- |
| `app`, the name on the form and in the topic | `data-feedback-app` | `Feedback` |
| `endpoint`, the URL the JSON is posted to (any origin) | `data-feedback-endpoint` | `/api/contact/feedback`, a Magna CMS site's contact inbox |
| `headers`, fixed request headers (never a credential) | `data-feedback-headers` (JSON object) | none |
| `site`, a Magna CMS tenant slug sent as `x-magna-site` | `data-feedback-site` | none |
| `credentials`, fetch's mode | `data-feedback-credentials` | `same-origin` |
| `receipt(result)`, the reference in the response | | `submissionId`, else `id` |
| `submit(payload, {signal})`, sends it itself and resolves to the reference | | a POST |

Options passed to `openFeedback` win over `configureFeedback`, which wins over the attributes. `openFeedback(app, site, endpoint)` still works. A page whose body names an app (attribute or `configureFeedback`) opens the form on a double grip in XR with the scene rig, HUD or orbit viewport. Custom scenes can call `bindFeedbackXR(THREE, renderer, scene, camera)` during setup. Name and email are optional. Reply permission starts off and applies only with an email. Only Send submits the name, email, topic (`<app> / <kind>`), message and consent; a response without a reference is reported as a failure.

![Halo: a shared foundation for immersive interfaces](docs/assets/Halo_Hero.png)

Halo is a browser-native Three.js runtime for 3D scenes and WebXR experiences.
It provides the scene rig, navigation, animation loop, selection, XR controllers,
and an in-canvas WebGL HUD for desktop, touch, and immersive applications.

**Apache-2.0. Developers and AI coding agents are welcome to use, modify,
distribute, and contribute.** Third-party components retain their own licenses.

## Try the included example

Install Node.js 24 and npm 11, then:

```sh
git clone https://github.com/Rick-Boardman/vr-halo.git
cd vr-halo
npm ci
npm start
```

Open http://127.0.0.1:8080/examples/chat-panel/. No account, API key, private
repository, neighboring checkout, or cloud deployment is required. WebXR needs
HTTPS outside localhost and a compatible browser/device.

## Canvas-free presentation

[Blacksmith](https://www.gamesinbloom.com/blacksmith/) uses the released
Arcade 0.66.3 presentation grip and projects the same forge state into SVG, 3D and
WebXR. The example owns a shop shift: customers, heat, reheat, five-zone
strikes and quality pay. Read `examples/blacksmith/recipe.json` and run
`npm ci --prefix examples/blacksmith --ignore-scripts` before
`node scripts/look-at-blacksmith.mjs`. The test covers touch, keyboard,
the steady mode, selling the first piece and headset trigger controls.
Use `node scripts/stage-blacksmith.mjs` to build the standalone web tree.

[River Line](https://www.gamesinbloom.com/trolley-lab/) puts the player in
the cab. The camera delay and braking model still run in SVG, 3D and WebXR.
The route, fares and units are in `examples/trolley/recipe.json`.
`compare()` remains the measured stop used by the model tests. The live page
is the evening run.

Import `createDomView` from `@rb/halo/dom`. Bind a trusted HTML or SVG template to pure
state projections. A binding selects one element, reads a frame and writes text,
visibility, a gauge value or SVG geometry. No document globals, frame scheduler,
Three.js or WebGL are required to import it. Keep controls native, expose a text
summary, and let the host schedule renders and remove its template on disposal.
See [River Line](examples/trolley/index.html) and its [recipe](examples/trolley/recipe.json).
Run `npm ci --prefix examples/trolley --ignore-scripts` before serving the example
with `npm start`. The pinned Arcade Simulation archive is an example dependency only.
The staged lab includes the archive's manifest and license alongside the simulation
modules so both hosted copies can be checked against the example lockfile.
Visit `/examples/trolley/` and run `node --test examples/trolley/model.test.mjs`.
The cab uses a fixed-step toy model. Never use it for vehicle control.

## Environment helpers

Import `daylight(hour, offset)`, `phaseLight(time, count, fade)` and `fitPanel(x, y, width, height, viewportWidth, viewportHeight, inset)` from `@rb/halo/src/environment.js`. The first two return solar angles and twilight weights or phase indices and a smooth blend for any renderer. For example, sample `phaseLight(days / 3)` for four three-day seasons. Panel bounds use CSS pixels. These pure helpers own no scene or event listeners.

## What it provides

Import `skinnedContacts` from `@rb/halo/skinned-contacts`. Call
`skinnedContacts(root,{height,floor})` on a neutral rig using root-local
dimensions. Optional `cell` and `band` control horizontal sampling and
the height above the floor to include. After posing, `measure()` returns
the lowest sampled Y and updates each entry in `groups` with a mutable
root-local `point` for its mesh and joint. The caller owns shadows,
placement and disposal. Recreate the sampler if geometry changes.

Use `profileGeometry([[0,.4],[.5,1],[1,.25]])` from `@rb/halo/profiles`
for a capped, UV-mapped surface centered at the origin. Sections are
`[height,width,depth=width,xOffset=0,zOffset=0]`, increasing from 0 to 1.
Keep the ellipse inside the unit box. Scale the mesh to world dimensions.
For repeated parts use `geometryPool(primitives)`, call `resolve(shape)`
for each visible part, then `finish()` once per frame and `dispose()` on exit.
The caller owns named primitives. The pool owns the generated profiles.

`@rb/halo/src/view-layout.js` provides opt-in `lookAtPoint(from, target)` rig angles, `frameDistance(radius, verticalDegrees, aspect, padding)` in world units, `panelBudget(width, height, immersive)` in CSS pixels, `detailBand(distance, ascendingThresholds)` and `placeTabletop(rig, x, z, scale, eye, surface, reach)` with physical eye height, surface height and reach in metres. Existing controls remain unchanged.

- Scene/HUD bootstrap and canonical render ordering.
- Desktop, touch, flat/isometric, and immersive navigation primitives.
- WebGL HUD windows, text, tooltips, skins, editors, form controls, a graphics and sound
  settings window, and application-fed chat panels. In a headset the HUD draws on its own
  sphere and stays in front of the world: while presenting, its materials skip the depth
  test, so nearer scene meshes leave the panels visible, and a controller ray that hits a
  panel belongs to that panel. Place scene content with `getXrFocusDistance()`.
- Desktop window layout (`src/hud-desktop-layout.js`): the application gives each window's frame for a viewport;
  Halo applies them, keeps windows a person moved or resized, fits every frame on screen, places the hotbar and
  schedules layout and the hotbar's first appearance.
- Sparse XZ batches for scenery culling and detail selection (see the runtime API).
- World-object selection, XR controllers, nonnegative frame deltas, and cleanup helpers.
- Device input: keys, XR sticks and buttons, VR hands and phone tilt mapped to
  configurable axes and actions, with the motion-permission rules built in.
- Optional system-keyboard integration when the immersive browser reports support.

Applications own their world, game rules, data, network transports, and persistence.
Graph-specific rendering and Mermaid layout belong in Lattice.

## Installation and releases

Pin the current tag, Halo v0.8.8:

```sh
npm install three@0.185.1 troika-three-text@0.52.4 github:Rick-Boardman/vr-halo#v0.8.8
```

See [the quick start](docs/quick-start.md) for browser import maps and a runnable
example. Packages that published a tarball and checksum are on
[Releases](https://github.com/Rick-Boardman/vr-halo/releases) through v0.3.1.
Browser-native modules need an import map; bundlers resolve package imports
normally. Keep one Three.js instance.

The package entry point is `@rb/halo`; narrow exports include `/navigation`,
`/tiles`, `/ui`, `/ui/editor`, `/xr`, `/input`, and `/curve-surface`.

## Test in an emulated headset

`@rb/halo/testing/emulated-headset.mjs` drives a Halo app in a Playwright browser with a real WebXR runtime:
Meta's [Immersive Web Emulator](https://github.com/meta-quest/immersive-web-emulator) (IWER, MIT). Add `iwer`
as a devDependency of the app, then:

```js
import { installEmulatedHeadset, enterVr, exitVr, hudWindowPoint, aimController, pullTrigger } from "@rb/halo/testing/emulated-headset.mjs";

await installEmulatedHeadset(context);              // a Meta Quest 3 in every page, before its scripts run
await enterVr(page, "window.myApp.ctx");            // the HUD's own Enter VR click; a real immersive-vr session
await aimController(page, "window.myApp.ctx", await hudWindowPoint(page, "window.myApp.ctx", "palette"));
await pullTrigger(page);                            // a WebXR select through the app's own input path
await exitVr(page, "window.myApp.ctx");
```

The second argument is a page expression yielding the app's `{ renderer, hudSystem }`. `aimController` takes any
world point, so a test can also aim at scene objects; `clearShot` picks a point on one that no other candidate covers
along the controller's ray. `headsetColorAt` reads the colour the left eye drew at a world point.
This is not a physical headset: it proves session entry, ray
picking, input and layout, not optics, tracking, comfort or performance. `npm run test:browser` runs it on the
chat-panel example (`scripts/look-at-emulated-headset.mjs`).

`@rb/halo/testing/hud-pointing.mjs` finds what a person points at, from Halo's own row metrics and slot meshes:
`hudRowPoint` (a window row by its label), `hotbarSlotPoint` (a slot by its tooltip, with client and world
points), `hudToClient`, `hudWindow`, `shownHudWindows`, and `frames` (wait for rendered frames, not a fixed sleep).

## Develop and contribute

```sh
npm run build
npx playwright install chromium
npm run test:browser
npm run audit:release
npm run pack:deliverable
npm run gate
```

`npm run gate` discovers consumers from the committed `origin/main` of repositories
beside the checkout (an `index.html` plus `@rb/halo` in `package.json`). It clones those
exact commits into disposable `.scratchpad/consumer-gate-*` directories, runs `npm ci`
from each committed lockfile, then runs this working copy in place of their pinned
Halo in headless Chromium. Sibling branches, dirty files and installed modules are
never served or changed. The gate prints each consumer commit; its baseline is the
locally recorded `origin/main`, so refresh those remote-tracking refs before release
if needed. Missing lockfiles and failed installs fail the gate; temporary clones are
removed on success or failure. `--only name,name` selects consumers and rejects unknown
names; `--root <directory>` changes the discovery directory.
It fails on page errors, console errors or a Halo file that did not load.
A consumer whose first screen is a menu over a hidden canvas declares how to reach the
scene in its own `package.json`, `"haloGate": { "enter": ["#solo"] }`: CSS selectors the gate
clicks in order, once the page's network is idle, before it waits for a visible canvas.
A hidden canvas with no declared entry fails with that instruction instead of a timeout.
`--enter name=selector` (repeatable, in order) replaces a consumer's entry flow for one run,
to try it before the consumer commits it.
For a game with a public standalone mode and no lobby server in the isolated
harness, pass `--query garbage-can-race=solo=1`. Repeat the flag for more
parameters. Use public options only. The gate records the keys and serves
unchanged consumer files. This tests solo entry and does not exercise a live lobby.
It also serves this checkout's `three` (the exact peer) to each consumer's
`node_modules/three`, since moving the Halo pin moves `three` too; `--own-three` keeps each
consumer's freshly installed locked copy. Run it before tagging a release; see `scripts/consumer-gate.mjs`.
For a breaking peer upgrade, `--overlay <directory>` also tests isolated migrated
consumer files without editing consumer checkouts. It prints file hashes and fails
if an overlay file is not exercised. Keep the unmodified run as evidence too; see
the [repeatable v0.3.0 migration probe](docs/runtime-contracts.md#repeatable-migrated-consumer-gate).

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md).
AI-assisted contributions use the same licensing, testing, and review standards.
Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## Documentation

### Standalone HUD

Install the `rb-halo-hud` release archive in a Three.js host that owns its
scene, camera and frame loop. See the [HUD package guide](https://github.com/Rick-Boardman/vr-halo/blob/v0.3.47/packages/hud/README.md).
Existing Halo apps can use `@rb/halo/hud/system` (browser prefix maps:
`@rb/halo/src/hud-system.js`) or retain `@rb/halo/hud` for scene integration.

### Standalone input and spatial math

[Halo Input](src/controls/input/README.md) maps keys, sticks, hands and
orientation to actions. [Halo Spatial](src/spatial/README.md) provides
camera framing, pointer projection, scalar math and spatial batching.
Use `@rb/halo/input` and `@rb/halo/spatial` inside Halo applications.
With a browser prefix map use `@rb/halo/src/input/index.js` and
`@rb/halo/src/spatial/index.js`. The standalone downloads have no peers.

### Standalone controls

Use `@rb/halo/controls` for navigation without loading the scene runtime.
Browser import maps with a Halo prefix can use `@rb/halo/src/controls/index.js`.
The same source ships independently as [Halo Controls](src/controls/README.md).
Existing navigation and input paths forward to the same implementations.

### Ground and board navigation

Use `src/navigation/surface-navigation.js` for the following controls.

- `createGroundNavigation` reads a held-key record or set and optional XR sources.
  Apply the returned XZ displacement after checking collisions. Set `workKey` to reserve F and use arrow keys for pitch.
- `bindSurfaceDrag` separates primary drag, secondary pan and taps. Dispose the returned binding when leaving the scene.
- `createProjectedBoard` owns canvas map offsets, tilt, rotation and zoom.
- `createFollowNavigation` and `panFollowTarget` move a vehicle camera relative to its boom.

For Three.js boards enable `board: true` in `createFlatSceneViewportControls`
or `createPerspectiveOrbitViewport` and call `updateTravel(dt)` in seconds.
The flat viewport also accepts analog pan axes after dt. Both support W/S zoom, X auto-zoom,
A/D and T/G strafe along the camera axes, Shift for speed, Q/E turn and R/F tilt. The orbit viewport accepts `board: {speed}`
in distances per second. Dispose the viewport or orbit controls on teardown.

For free spatial navigation use `profile: "flight"` in
`createSceneHudBootstrap` and pass its navigation to `renderHudFrame`.
Left drag looks continuously using pointer lock where available. Release to
restore the pointer. Right drag pans in the view plane. WASD moves relative
to the view, Q/E turns, R/F pitches, T/G rises or descends along local up,
and Shift accelerates. Keep HUD gestures separate from scene drags.

### Desktop look and travel

The [navigation guide](docs/navigation.md) covers the nine profiles, keyboard,
gamepad, XR, instrument display and shell simulator. Use the upright profile
for look-directed travel without accumulating bank. Choose spatial to cross
vertical or flight for local-axis turns. Mounted cameras can look independently.

An open design question remains for exploration after deliberate roll. Should
mouse look keep that exact bank through subsequent turns? Use the network and
gates exercises to compare the current world-up and local-up behavior.

### Further reading and configuration

- [Quick start](docs/quick-start.md)
- [Runtime API](src/README.md)
- [Runtime contracts](docs/runtime-contracts.md)
- [HUD window skinning](HUD-WINDOW-SKINNING.md)
- [Immersive system keyboard and device-testing limits](SYSTEM-KEYBOARD.md)
- [Package delivery](DELIVERY.md)
- [Third-party components and asset provenance](THIRD_PARTY.md)
- [Public release audit](docs/release-audit.md)
- [LICENSE](LICENSE) and [NOTICE](NOTICE)

Set `navigationOptions.rightDragPan` to `true` for right-button ground-plane panning at the current facing and height. Drag-to-look keeps its existing button and takes priority if already assigned to the right button. HUD presses and headset input stay separate.

Use `pitchMode: "flight"` in free flight for local yaw, pitch and roll through the poles. Use `mouseLookButton: 0, rightDragPan: true` for rotation and panning.

Every editable HUD text input offers browser dictation where the browser has speech recognition: the shared text editor (`createHudTextEditor`, so `createHudTextPrompt`, multiline property rows and the chat field) puts a **Mic** button in its footer, beside a docked field, and `createHudPropertySheet` puts one under a text row while it is edited. Dictation appends to the field, ends when the field submits, and never submits by itself; read-only editors and browsers without speech recognition show no Mic. Pass `dictation: false` to the editor to leave it out, or `speechRecognition` to supply the constructor (tests pass a fake). Feedback uses the same `@rb/halo/src/ui/dictation.js`; for a field of your own, bind `createFieldDictation` to a draft with getText and setText, pass Recognition from speechRecognitionConstructor(), and dispose on close. Browser speech services may process audio remotely. Mic requires user activation.

## Development diagnostics and scenarios

Import createDiagnostics and runScenario from @rb/halo. In a development build:

```js
const diagnostics = createDiagnostics({ hz: 90, capacity: 300 });
const remove = diagnostics.provide("selection", () => ({ selectedId }));
startAnimationLoop({ renderer, THREE, diagnostics, onFrame(frame) {
  update(frame.dt);
  renderHudFrame({ ...frame, renderer, scene, camera, hudSystem, navigation });
}});
await runScenario([{ action: "select", args: "a" }, { wait: "selected" }, { budget: 12 }], {
  actions: { select }, checks: { selected: s => s.providers.selection.selectedId === "a" },
  tick: () => new Promise(resolve => requestAnimationFrame(() => resolve())),
  inspect: diagnostics.snapshot, maxFrames: 120
});
remove();
```

Snapshot returns the recent frames, p95 frame interval in ms, missed count and a
capture at over twice the budget (one per capacity window). CPU submission time
does not measure GPU completion. Optionally pass gl (the renderer's WebGL2
context) for delayed gpuMs samples where gpuSupported is true. Reserve elapsed
queries for this recorder alone. Disjoint or backlogged frames can lack samples.
Stop the loop before calling diagnostics.dispose() to release pending queries.
World counters come from renderer.info after
world render. Providers run on demand and must return cloneable data. Keep
private data out. No global hook, storage or network is installed. Scenarios
also support { frames: n } and { assert: checkName }. Timeout defaults to 30 s.
Adapters own cleanup of pending asynchronous actions.

In /navigation, bindProfileInput takes optional keys such as { forward: "ArrowUp" }
and returns help rows. profileBindings validates overrides per profile before
listeners attach. Store overrides in the host. Gamepad and XR defaults remain.
In /src/environment.js, applyLook("noon" | "dusk" | "night", { sky, ambient, sun })
updates an existing background Color, ambient light and directional light.
