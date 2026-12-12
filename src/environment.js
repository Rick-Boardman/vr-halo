// SPDX-License-Identifier: Apache-2.0
const smooth = x => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Sample a local solar day. Offset changes daylight length, not the clock. */
export function daylight(hour, offset = 0) {
  if (!Number.isFinite(hour) || !Number.isFinite(offset) || Math.abs(offset) > 1) {
    throw new RangeError("Invalid solar time or offset");
  }
  const angle = (hour - 6) * Math.PI / 12;
  const altitude = Math.sin(angle) + offset;
  return {
    angle, altitude, day: smooth((altitude + .12) / .39),
    twilight: 1 - smooth(Math.abs(altitude) * 2.9),
  };
}

/** Blend the end of a phase into its successor; pass time in phase units. */
export function phaseLight(time, count = 4, fade = 1 / 3) {
  if (!Number.isFinite(time) || !Number.isSafeInteger(count) || count < 2 || !(fade > 0 && fade <= 1)) {
    throw new RangeError("Invalid phase");
  }
  const i = Math.floor(time), current = ((i % count) + count) % count;
  return { current, next: (current + 1) % count, blend: smooth((time - i - 1 + fade) / fade) };
}

/** Keep a contextual panel on screen. Inputs are CSS pixels in the same viewport. */
export function fitPanel(x, y, width, height, viewportWidth, viewportHeight, inset = 4) {
  if (![x, y, width, height, viewportWidth, viewportHeight, inset].every(Number.isFinite)
      || Math.min(width, height, viewportWidth, viewportHeight, inset) < 0) throw new RangeError("Invalid bounds");
  return {
    left: Math.max(inset, Math.min(viewportWidth - width - inset, x)),
    top: Math.max(inset, Math.min(viewportHeight - height - inset, y)),
  };
}
