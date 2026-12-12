// Angles follow the Halo camera rig (forward is -Z at yaw zero).
export function lookAtPoint(from, target) {
  const x = from.x - target.x, y = from.y - target.y, z = from.z - target.z;
  return { initialYaw: Math.atan2(x, z), initialPitch: Math.atan2(-y, Math.hypot(x, z)) };
}

// Fit a bounding sphere even when the horizontal field is the narrower one.
export function frameDistance(radius, verticalDegrees, aspect, padding = 1.12) {
  if (![radius, verticalDegrees, aspect, padding].every(Number.isFinite) ||
      radius <= 0 || aspect <= 0 || verticalDegrees <= 0 || verticalDegrees >= 180 || padding < 1) {
    throw new RangeError("Invalid framing dimensions");
  }
  const half = Math.atan(Math.tan(verticalDegrees * Math.PI / 360) * Math.min(1, aspect));
  return padding * radius / Math.sin(half);
}

export function panelBudget(width, height, immersive = false) {
  const compact = immersive || width < 820 || height < 540;
  return { compact, columns: compact ? 1 : 2, width: Math.min(compact ? 300 : 360, Math.max(0, width - 32)) };
}

export function placeTabletop(rig, x, z, scale, eye, surface, reach) {
  rig.scale.setScalar(scale);
  rig.position.set(x, (surface - eye) * scale, z + scale * reach);
}

// Return the index of the first enclosing distance band, or bands.length.
export function detailBand(distance, bands) {
  let i = 0;
  while (i < bands.length && distance >= bands[i]) i++;
  return i;
}
