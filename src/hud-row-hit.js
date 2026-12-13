// SPDX-License-Identifier: Apache-2.0
// Use the renderer's measured insets, including the skin and optional list appearance.
export function rowBounds(win, objects, title, pad, reserve = 0) {
  const box = objects?._rowBounds;
  return {
    contentX: win.x + (box?.left ?? pad),
    contentY: win.y + (box?.top ?? title + pad),
    contentW: box?.width ?? win.w - pad * 2 - reserve,
    contentH: box?.height ?? win.h - title - pad * 2,
  };
}

export function findVisibleLineIndex(meta, localY, lineH) {
  if (!Array.isArray(meta) || !meta.length || !Number.isFinite(localY)) return -1;

  let hasExplicitRowMetrics = false;
  for (let index = 0; index < meta.length; index += 1) {
    const row = meta[index];
    const rowTop = Number(row?.rowTopPx);
    const rowHeight = Number(row?.rowHeightPx);
    if (!Number.isFinite(rowTop) || !Number.isFinite(rowHeight) || rowHeight <= 0) continue;
    hasExplicitRowMetrics = true;
    if (localY >= rowTop && localY < rowTop + rowHeight) {
      return index;
    }
  }

  if (hasExplicitRowMetrics) return -1;
  const index = Math.floor(localY / lineH);
  return index >= 0 && index < meta.length ? index : -1;
}
