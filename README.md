# Halo

For held map movement, `createKeyboardTravel` in `@rb/halo/src/input/travel.js` reads normalized WASD, doubles speed with either Shift and clears on blur. Call `read()` for chart axes, `pan(camera,target,distance)` for ground movement and `dispose()` on teardown. `travelPace(keys)` reads the same modifier for custom movement. Free-flight rigs retain their configured fast multiplier.

`openFeedback(options)` from `@rb/halo/src/ui/feedback.js` opens a canvas form with a tap keyboard, dictation and a receipt. Any site chooses where its feedback goes, with `configureFeedback(options)` in code or attributes on the body:

| Option | Body attribute | Default |
| --- | --- | --- |
| `app`, the name on the form and in the topic | `data-feedback-app` | `Feedback` |
| `endpoint`, the URL the JSON is posted to (any origin) | `data-feedback-endpoint` | `/api/contact/submissions`, a Magna CMS site's contact inbox |
| `headers`, fixed request headers (never a credential) | `data-feedback-headers` (JSON object) | none |
| `site`, a Magna CMS tenant slug sent as `x-magna-site` | `data-feedback-site` | none |
| `credentials`, fetch's mode | `data-feedback-credentials` | `same-origin` |
| `receipt(result)`, the reference in the response | | `submissionId`, else `id` |
| `submit(payload, {signal})`, sends it itself and resolves to the reference | | a POST |

Options passed to `openFeedback` win over `configureFeedback`, which wins over the attributes. `openFeedback(app, site, endpoint)` still works. A page whose body names an app (attribute or `configureFeedback`) opens the form on a double grip in XR with the scene rig, HUD or orbit viewport. Custom scenes can call `bindFeedbackXR(THREE, renderer, scene, camera)` during setup. Only Send submits the name, email, topic (`<app> / <kind>`), message and consent; a response without a reference is reported as a failure.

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

## Environment helpers

Import `daylight(hour, offset)`, `phaseLight(time, count, fade)` and `fitPanel(x, y, width, height, viewportWidth, viewportHeight, inset)` from `@rb/halo/src/environment.js`. The first two return solar angles and twilight weights or phase indices and a smooth blend for any renderer. For example, sample `phaseLight(days / 3)` for four three-day seasons. Panel bounds use CSS pixels. These pure helpers own no scene or event listeners.

## What it provides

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

Pin the current tag, Halo v0.3.40:

```sh
npm install three@0.185.1 troika-three-text@0.52.4 github:Rick-Boardman/vr-halo#v0.3.40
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

### Ground and board navigation

Use `src/navigation/surface-navigation.js` for the following controls.

- `createGroundNavigation` reads a held-key record or set and optional XR sources.
  Apply the returned XZ displacement after checking collisions. Set `workKey` to reserve F and use arrow keys for pitch.
- `bindSurfaceDrag` separates primary drag, secondary pan and taps. Dispose the returned binding when leaving the scene.
- `createProjectedBoard` owns canvas map offsets, tilt, rotation and zoom.
- `createFollowNavigation` and `panFollowTarget` move a vehicle camera relative to its boom.

For Three.js boards enable `board: true` in `createFlatSceneViewportControls`
or `createPerspectiveOrbitViewport` and call `updateTravel(dt)` in seconds.
The flat viewport also accepts analog pan axes after dt. Both support WASD,
Shift, Q/E turn and R/F tilt. The orbit viewport accepts `board: {speed}`
in distances per second. Dispose the viewport or orbit controls on teardown.

For free spatial navigation use `rigOptions: { pitchMode: "flight" }` in
`createSceneHudBootstrap` and pass its navigation to `renderHudFrame`.
Left drag looks continuously using pointer lock where available. Release to
restore the pointer. Right drag pans in the view plane. WASD moves relative
to the view, Q/E turns, R/F pitches, T/G rises or descends along local up,
and Shift accelerates. Keep HUD gestures separate from scene drags.

### Desktop look and travel

Open discussion, 2026-12-14

In Command Center, looking around a stationary panel with the left mouse
button can leave the panel looking tilted. A world-fixed panel will always
change perspective as you look away. The useful test is to aim back at its
center and see whether its top edge is still level.

Today, Halo's `pitchMode: "flight"` turns the rig in place with left drag.
Both yaw and pitch use local axes, so a series of turns can accumulate roll
even without pressing a roll key. Q/E yaw, R/F pitch and Z/C roll. W/S move
forward and back along the rig's facing. A/D strafe left and right, T/G
strafe up and down, and right drag pans along those same two strafe axes.

The preferred behavior for most games and apps is to **travel where you
look without adding roll from the mouse**. These are design choices under
discussion, not three shipped settings.

| Behavior | Left drag | Where W takes you |
| --- | --- | --- |
| Look-directed travel (preferred) | Turn and look up or down while keeping the horizon level from a level start | Along the view, including uphill or downhill |
| Independent look-around | Turn the camera independently of the rig | Along the rig's original heading, even while looking sideways |
| True flight (existing) | Turn around the rig's local axes, including through vertical | Along the rig's current forward axis, even when inverted |

For look-directed travel, try yaw around world up and pitch around the
unbanked right axis. Keep right drag in the view plane. Test by looking
up 30 degrees and pressing W (you should climb), then repeatedly looking
around the corners of a panel and returning to center (no accumulated
tilt). S should retrace the same line with the view held still.

Two decisions remain open. Should mouse look preserve a deliberate Z/C
bank until the player levels it? Should pitch stop just short of straight
up or down, where the horizon no longer defines a unique heading? Check
R/F against the same pitch policy. Keep true flight available for apps
that need full loops and inverted travel.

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
