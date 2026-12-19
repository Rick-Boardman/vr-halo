# Halo HUD

Install the rb-halo-hud tarball with Three.js 0.185.1 and troika-three-text
0.52.4. Share the host's Three.js instance. With browser import maps, point
`@rb/halo-hud` at the installed `src/hud-system.js` and map the peers and
Troika dependencies as in Halo's chat-panel example. Serve the entire
package, including src/assets.

```js
import * as THREE from "three";
import { createHudSystem } from "@rb/halo-hud";

// Attach your camera to the scene before creating the HUD.
const hud = createHudSystem({ THREE, renderer, scene, camera, uiPreset: "minimal" });
hud.createWindow("station", { title: "Station", x: 360, y: 300, w: 340, h: 200 });
hud.setWindowLines("station", ["Next stop: Cordova"]);

// Call from your animation loop with elapsed seconds.
function frame(dt) {
  renderer.render(scene, camera);
  hud.update(dt);
  hud.renderDebugOverlay();
}
```

Render first so Three.js refreshes controller poses before WebXR hit testing.
Use `hud.isClientPointOverUi(x, y)` to keep world controls from acting on
HUD clicks. Call `hud.handleResize()` after resizing if automatic resize
handling is disabled. Destroy custom windows with `hud.destroyWindow(key)`
and call `hud.dispose()` on teardown. The host owns the renderer and loop.

Narrow entries include /windows, /presets, /layout, /desktop-layout,
/appearance, /skin, /panels, /forms, /editor, /settings and /path-camera.
Custom skin images are host supplied. See HUD-WINDOW-SKINNING.md and
SYSTEM-KEYBOARD.md in the archive.

If you already install Halo, use `@rb/halo/hud/system` for this factory
or retain `@rb/halo/hud` for scene integration.
