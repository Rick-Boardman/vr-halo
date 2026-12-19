// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as input from "@rb/halo/input";
import * as controls from "@rb/halo/controls";
import * as spatial from "@rb/halo/spatial";

for (const [folder, api] of [["controls/input", input], ["spatial", spatial], ["controls", controls]]) {
  test(folder + " exports match Halo and stay inside the standalone file list", async () => {
    const base = new URL("../src/" + folder + "/", import.meta.url);
    const pkg = JSON.parse(await readFile(new URL("package.json", base), "utf8"));
    assert.equal(pkg.dependencies, undefined);
    assert.equal(pkg.peerDependencies, undefined);
    const files = new Set(pkg.files);
    for (const target of Object.values(pkg.exports)) {
      const mod = await import(new URL(target, base));
      for (const [name, value] of Object.entries(mod)) assert.equal(api[name], value, name);
    }
    const visited = new Set();
    async function check(url) {
      if (visited.has(url.href)) return;
      visited.add(url.href);
      assert.ok(url.href.startsWith(base.href), url.href);
      const path = url.href.slice(base.href.length);
      assert.ok(files.has(path) || files.has(path.split("/")[0]), path);
      const source = await readFile(url, "utf8");
      for (const [, specifier] of source.matchAll(/(?:from\s+|import\s*)["']([^"']+)["']/g)) {
        assert.ok(specifier.startsWith("."), specifier);
        await check(new URL(specifier, url));
      }
    }
    for (const target of Object.values(pkg.exports)) await check(new URL(target, base));
  });
}

test("Halo shares adapters with controls and preserves spatial imports", async () => {
  assert.equal(input.keyAxis, controls.keyAxis);
  assert.equal(input.stickPair, controls.stickPair);
  for (const name of ["view-layout", "scalar-math", "pointer-coordinates", "spatial-batches"]) {
    const original = await import("../src/" + name + ".js");
    for (const [key, value] of Object.entries(original)) assert.equal(spatial[key], value, key);
  }
});
