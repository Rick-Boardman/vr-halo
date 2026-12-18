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

/** Apply an art direction to existing Three.js lights and a background Color. */
export function applyLook(name, { sky, ambient, sun }) {
  const looks = {
    noon: [0x93ccff, 0xe0eeff, 1.1, 0xfff4dd, 2.1, 12],
    dusk: [0xf69472, 0xaeafff, .65, 0xffb062, 1.3, 17.5],
    night: [0x0c1633, 0x8fa9ff, .35, 0xcfdfff, .45, 0]
  };
  if (!Object.hasOwn(looks, name)) throw new Error("halo: unknown look");
  const [background, fill, intensity, key, strength, hour] = looks[name];
  sky.set(background);
  ambient.color.set(fill);
  ambient.intensity = intensity;
  sun.color.set(key);
  sun.intensity = strength;
  const solar = daylight(hour);
  sun.position.set(Math.cos(solar.angle), Math.abs(solar.altitude), .25);
  return solar;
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
