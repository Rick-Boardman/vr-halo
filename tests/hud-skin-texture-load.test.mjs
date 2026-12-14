import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { loadHudWindowSkinTextures, whenHudTextureLoaded } from "../src/hud-window-skin-runtime.js";

// A copy of a skin texture made before its image arrives must not be marked for upload until the image is there:
// three.js warns "Texture marked for update but no image data found" every frame until then (LocalCiv's headset test).
function loaderThatWaits() {
  const pending = [];
  class TextureLoader {
    load(url, onLoad) {
      const texture = new THREE.Texture();
      texture.name = url;
      pending.push(() => { texture.image = { width: 4, height: 4 }; texture.needsUpdate = true; onLoad?.(texture); });
      return texture;
    }
  }
  return { three: { ...THREE, TextureLoader }, finish: () => pending.splice(0).forEach((run) => run()) };
}

test("what waits for a skin image runs when it arrives, so a copy is never made without one", () => {
  const { three, finish } = loaderThatWaits();
  const skin = loadHudWindowSkinTextures(three, "skin/");
  let copy = null;
  assert.equal(whenHudTextureLoaded(skin.headerBar, () => { copy = skin.headerBar.clone(); }), false);
  assert.equal(copy, null, "no copy while the image loads");
  finish();
  assert.ok(copy?.image, "the copy is made with the loaded image");
  assert.ok(copy.version > 0, "and is marked for upload");
  // Once loaded, it runs at once.
  let again = false;
  assert.equal(whenHudTextureLoaded(skin.headerBar, () => { again = true; }), true);
  assert.equal(again, true);
});

test("another instance of the module sees the pending load (Halo imports it with and without a query)", async () => {
  const other = await import("../src/hud-window-skin-runtime.js?instance=2");
  const { three, finish } = loaderThatWaits();
  const skin = loadHudWindowSkinTextures(three, "skin/");
  let copy = null;
  assert.equal(other.whenHudTextureLoaded(skin.headerBar, () => { copy = skin.headerBar.clone(); }), false);
  finish();
  assert.ok(copy?.image);
  assert.equal(Object.getOwnPropertySymbols(copy).length, 0, "a copy carries no pending state");
});

test("a texture from elsewhere runs at once, as before", () => {
  let ran = false;
  assert.equal(whenHudTextureLoaded(new THREE.Texture(), () => { ran = true; }), true);
  assert.equal(ran, true);
});
