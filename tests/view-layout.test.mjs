import test from 'node:test';
import assert from 'node:assert/strict';
import { lookAtPoint, frameDistance, panelBudget, placeTabletop, detailBand } from '../src/view-layout.js';

test('frame and aim at the town across device orientations', () => {
  const angles = lookAtPoint({ x: 10, y: 8, z: 10 }, { x: 0, y: 0, z: 0 });
  assert.equal(angles.initialYaw, Math.PI / 4);
  assert.ok(angles.initialPitch < 0);
  assert.ok(frameDistance(3, 60, .5) > frameDistance(3, 60, 2));
  assert.throws(() => frameDistance(3, 0, 1));
  assert.equal(panelBudget(350, 750).columns, 1);
  assert.equal(panelBudget(1600, 900, true).compact, true);
  assert.equal(detailBand(20, [10, 20]), 2);
});

test('scaled table preserves eye offset', () => {
  let scale, position;
  placeTabletop({ scale: {setScalar: s => scale = s}, position: {set: (...p) => position = p} },
    3, 7, 20, 1.5, 1, 2);
  assert.equal(scale, 20);
  assert.deepEqual(position, [3, -10, 47]);
});
