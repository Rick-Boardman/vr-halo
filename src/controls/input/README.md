# Halo Input

Install the standalone `rb-halo-input` tarball from the Halo release or use
`@rb/halo/input` in an existing Halo app. Use the root export for all device
adapters or import /keyboard, /sticks, /hands, /orientation or /mapping.

```js
import { keyAxis } from "@rb/halo-input";
const turn = keyAxis(new Set(["A"]), { negative: ["A"], positive: ["D"] });
// turn === -1
```

Input maps readings to axes and actions. The host supplies samples and
decides how to move. For phone tilt, use HTTPS or localhost and request
permission from an activating gesture. Handle denied permission and missing
samples explicitly. See orientation.js for the adapter lifecycle and limitations.
No rendering library or DOM is needed to import the modules.
