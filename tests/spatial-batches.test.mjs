// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { spatialBatches } from "../src/spatial-batches.js";

test("sparse batches group signed positions without allocating empty space", () => {
  const points = [[-1,0],[0,0],[-8,7],[800000,-8]];
  const cells = spatialBatches(points, { size:8, x:p=>p[0], z:p=>p[1] });
  assert.deepEqual(cells.map(c=>[c.column,c.row]), [[-1,0],[0,0],[100000,-1]]);
  assert.deepEqual(cells[0].items,[points[0],points[2]]);
  assert.equal(cells[0].items[0],points[0]);
  assert.equal(cells[0].intersects(3,-4,5),true);
  assert.equal(cells[0].intersects(3,-4,4.99),false);
  assert.equal(cells[1].intersects(0,0,0),true);
});

test("invalid dimensions and coordinates fail before rendering", () => {
  assert.throws(()=>spatialBatches([], {size:0}),RangeError);
  assert.throws(()=>spatialBatches([{x:NaN,z:0}], {size:1}),RangeError);
  assert.throws(()=>spatialBatches([{x:2,z:1}], {size:2})[0].intersects(1,2,-1),RangeError);
});
