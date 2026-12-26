# Halo Controls

Vehicle travel and framing are independent. Use `vehicleProfile` with
`track`, `drive` or `gravity` and a `cab`, `follow`, `chase`, `orbit` or
`free` camera. Keep one `createSubjectFollow()` per tracked view, reset
on subject changes, and call `track(eye, target, subject, headingRadians)`
each frame. Only Chase uses `createChaseReturn()` to settle after release.

Renderer-independent ES modules for document, board, ground, first-person action, upright, spatial,
flight, vehicle and follow navigation. No runtime dependencies. A host owns
the camera, display, simulation clock and scene. Pass DOM elements and input
sources when binding controls. Importing the package installs no listeners.

Use `navigationProfile("action")` for grounded movement with left-button
actions and right-drag look. `createActionPointer` accepts that profile
for a mouse-only integration alongside a game's touch, keyboard and XR handlers.

From a Halo checkout, run `npm pack ./src/controls` and install the resulting
tarball in your project. The package is distributed from Halo, with no npm
registry account required. Use one source in an app. When already using Halo,
import from `@rb/halo/controls` instead of installing a second copy.

```js
import { navigationProfile, profileBindings } from "@rb/halo-controls";

const profile = navigationProfile("vehicle");
const bindings = profileBindings(profile, { forward: "ArrowUp" });
console.log(bindings.resolve("ArrowUp")); // KeyW, the canonical forward slot
```

The root entry includes keyboard, stick and travel helpers. Narrow entries
`/profiles`, `/bindings` and `/surface` expose profile math, input binding and
ground, follow and projected board controls respectively. Browsers without
a bundler can map the package name to the installed `index.js` or load that
file directly as a module. Keep the input and navigation folders beside it.
