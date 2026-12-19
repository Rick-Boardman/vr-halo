// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as halo from "@rb/halo";
import * as legacy from "@rb/halo/hud";
import * as system from "@rb/halo/hud/system";
import { stageHud } from "../scripts/stage-hud.mjs";

test("integrated HUD shares its factory and retains host helpers", () => {
  assert.equal(halo.createHudSystem, system.createHudSystem);
  for (const [key, value] of Object.entries(system)) assert.equal(legacy[key], value, key);
  for (const key of ["createSceneNavigation", "createXrControllers", "createWorldHoverOutline",
    "createSceneRig", "renderHudFrame", "createSceneHudBootstrap"]) {
    assert.equal(typeof legacy[key], "function", key);
    assert.ok(!(key in system), key);
  }
});

test("standalone HUD ships its own modules, fonts and notices without a scene runtime", async () => {
  const dir = await stageHud();
  const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  const host = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.deepEqual(manifest.peerDependencies, host.peerDependencies);
  for (const target of Object.values(manifest.exports)) {
    const api = await import(pathToFileURL(join(dir, target)));
    assert.ok(Object.keys(api).length, target);
  }
  for (const file of ["hud.js", "scene-hud-bootstrap.js", "rig.js", "frame-loop.js", "navigation/scene-navigation.js"])
    assert.ok(!existsSync(join(dir, "src", file)), file);
  for (const file of ["LICENSE", "NOTICE", "THIRD_PARTY.md", "src/assets/LICENSES",
    "src/assets/inter-latin-400-normal.woff", "src/assets/unicode-fonts"])
    assert.ok(existsSync(join(dir, file)), file);
});
