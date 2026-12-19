// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import * as controls from "@rb/halo/controls";
import * as profiles from "../src/navigation/profiles.js";
import * as bindings from "../src/navigation/profile-input.js";
import * as surface from "../src/navigation/surface-navigation.js";
import * as keyboard from "../src/input/keyboard.js";
import * as sticks from "../src/input/sticks.js";
import * as travel from "../src/input/travel.js";

test("legacy imports and Halo Controls share all six modules", () => {
  for (const api of [profiles, bindings, surface, keyboard, sticks, travel]) {
    for (const [name, value] of Object.entries(api)) {
      assert.equal(controls[name], value, name);
    }
  }
});

test("standalone subpaths expose the same controls without a renderer or DOM", async () => {
  const { default: manifest } = await import("../src/controls/package.json", { with: { type: "json" } });
  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.peerDependencies, undefined);
  for (const target of Object.values(manifest.exports)) {
    const api = await import(new URL(target, new URL("../src/controls/", import.meta.url)));
    assert.ok(Object.keys(api).length);
    for (const [name, value] of Object.entries(api)) assert.equal(controls[name], value, name);
  }
  const vehicle = controls.navigationProfile("vehicle");
  const bindings = controls.profileBindings(vehicle, { forward: "ArrowUp" });
  assert.equal(bindings.resolve("ArrowUp"), "KeyW");
  assert.equal(bindings.resolve("KeyW"), undefined);
});
