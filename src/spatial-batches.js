// SPDX-License-Identifier: Apache-2.0
/**
 * Group static placements into sparse XZ cells, preserving input order inside
 * each batch. Coordinates are sampled once. Rebuild after moving placements.
 * The caller owns the items, draw calls, LOD distances and resource disposal.
 * @template T
 * @param {Iterable<T>} items
 * @param {{size:number, x?:(item:T)=>number, z?:(item:T)=>number}} options
 * @returns {Array<{column:number,row:number,items:T[],intersects:(x:number,z:number,radius:number)=>boolean}>}
 */
export function spatialBatches(items, { size, x = item => item.x, z = item => item.z }) {
  if (!Number.isFinite(size) || size <= 0) throw new RangeError("Expected a positive finite cell size");
  const cells = new Map();
  for (const item of items) {
    const u = x(item), v = z(item);
    const column = Math.floor(u / size), row = Math.floor(v / size);
    if (!Number.isSafeInteger(column) || !Number.isSafeInteger(row)) {
      throw new RangeError("Placement outside the grid coordinate range");
    }
    const key = column + "/" + row;
    let cell = cells.get(key);
    if (!cell) {
      const left = column * size, top = row * size;
      cell = {
        column, row, items: [],
        // A conservative circle/box test. Include a touching cell on either side.
        intersects(cx, cz, radius) {
          if (!Number.isFinite(radius) || radius < 0) throw new RangeError("Invalid radius");
          const dx = Math.max(left - cx, cx - (left + size), 0);
          const dz = Math.max(top - cz, cz - (top + size), 0);
          return dx * dx + dz * dz <= radius * radius;
        }
      };
      cells.set(key, cell);
    }
    cell.items.push(item);
  }
  return [...cells.values()];
}
