# Halo Spatial

Use `@rb/halo/spatial` with Halo or install the standalone `rb-halo-spatial`
release tarball. All functions are available from the root. Narrow imports
are /view-layout, /pointer-coordinates, /scalar-math and /spatial-batches.

```js
import { frameDistance, spatialBatches } from "@rb/halo-spatial";
const distance = frameDistance(10, 60, 16 / 9);
const cells = spatialBatches([{ x: 2, z: 4 }], { size: 8 });
```

Camera framing uses a vertical field of view in degrees and width / height.
Rebuild the XZ cells after moving objects. Pointer conversion reads a supplied
element rectangle. Tabletop placement changes the supplied rig. The host
owns rendering, DOM events, scene objects and their disposal.
