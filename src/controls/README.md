# Halo Controls

Renderer-independent ES modules for document, board, ground, upright, spatial,
flight, vehicle and follow navigation. No runtime dependencies. A host owns
the camera, display, simulation clock and scene. Pass DOM elements and input
sources when binding controls. Importing the package installs no listeners.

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
