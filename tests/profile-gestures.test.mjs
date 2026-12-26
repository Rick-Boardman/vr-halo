import test from "node:test";
import assert from "node:assert/strict";
import {navigationProfile, navigationHelp} from "../src/navigation/profiles.js";

test("help describes the active view and its gesture overrides", () => {
  const keys = (id, options) => Object.fromEntries(navigationHelp(navigationProfile(id, options)));
  assert.equal(keys("upright")["Right drag"], "Pan");
  assert.equal(keys("upright").Wheel, "Zoom");
  assert.equal(keys("upright")["Z/C"], undefined);
  assert.equal(keys("upright", {rightDragPan:false})["Right drag"], undefined);
  assert.equal(keys("upright", {zoomEnabled:false}).Wheel, undefined);
  assert.equal(keys("spatial", {zoomEnabled:true}).Wheel, "Zoom");
  assert.equal(keys("ground")["Right drag"], undefined);
  assert.equal(keys("vehicle").Wheel, undefined);
});
