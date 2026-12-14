import test from "node:test";
import assert from "node:assert/strict";
import { hudWindowRayTarget } from "../src/hud-vr-pointer-runtime.js";

// The controller ray and the debug overlay's ray pick the same windows; a hidden one is parked off the layout but its
// collider can still lie on the VR sphere, so neither may hit it.
test("a shown window's collider takes the ray; a hidden or undrawn one does not", () => {
  const hit = { isMesh: true, visible: true };
  assert.equal(hudWindowRayTarget({ hit }), hit);
  assert.equal(hudWindowRayTarget({ hit, _hiddenByOffscreen: true }), null);
  assert.equal(hudWindowRayTarget({ hit: { isMesh: true, visible: false } }), null);
  assert.equal(hudWindowRayTarget({ hit: { visible: true } }), null, "not a mesh");
  assert.equal(hudWindowRayTarget(undefined), null);
});
