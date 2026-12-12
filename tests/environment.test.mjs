// SPDX-License-Identifier: Apache-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import { daylight, phaseLight, fitPanel } from "../src/environment.js";
test("solar sampling is cyclic and supports seasonal horizons", () => {
  assert.equal(daylight(0).day, 0);
  assert.equal(daylight(36).day, 1);
  assert(daylight(6, .2).day > daylight(6, -.2).day);
  assert.throws(() => daylight(NaN));
});
test("fade carries winter into spring and panels stay in bounds", () => {
  assert.equal(phaseLight(-.1).next, 0);
  assert(Math.abs(phaseLight(3.75, 4, .5).blend - .5) < 1e-6);
  assert.deepEqual(fitPanel(299, -8, 160, 100, 300, 400), { left: 136, top: 4 });
});
