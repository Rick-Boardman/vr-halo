// SPDX-License-Identifier: Apache-2.0
// Values describe available actions. Unsupported actions have no binding.
const presets = {
  document: ["Document", "pan", "look", "scale"],
  board: ["Strategy board", "pan", "orbit", "scale"],
  ground: ["Grounded", "walk", "look", "compass"],
  action: ["First-person action", "walk", "look", "compass"],
  upright: ["Upright spatial", "fly", "look", "compass"],
  spatial: ["Unrestricted spatial", "fly", "look", "axes"],
  flight: ["True flight", "fly", "turn", "axes"],
  vehicle: ["Vehicle", "drive", "look", "compass"],
  follow: ["Follow", "distance", "orbit", "range"]
};
export const navigationModes = Object.freeze(Object.keys(presets));

export function navigationProfile(id, {rightDragPan, zoomEnabled, jump=false} = {}) {
  if (!navigationModes.includes(id)) throw new RangeError("Unknown navigation profile: " + id);
  const [title, travel, drag, indicator] = presets[id];
  if (jump && travel !== "walk") throw new RangeError("Jump requires a walking profile");
  const volume = travel === "fly", roll = id === "flight" || id === "spatial";
  return Object.freeze({id,title,travel,drag,indicator,roll,volume,
    ...(jump && {jump:true}),
    pan: id!=="action" && (rightDragPan ?? (volume || travel === "pan" || id === "follow")),
    dolly: volume && (zoomEnabled ?? id === "upright"),
    zoom: travel === "pan" || id === "follow",
    autoWalk: id === "vehicle" || volume || travel === "walk" || travel === "pan",
    acceleration: id === "flight" || id === "vehicle",
    pitchMode: id === "flight" ? "flight" : id === "spatial" ? "wrap" : "clamp"});
}

export function navigationHelp(p) {
  return [
    ["W/S", {pan:"Zoom in / out",fly:"Forward / back",walk:"Walk / back",drive:"Drive / reverse",distance:"Closer / farther"}[p.travel]],
    ["A/D", p.travel==="drive" ? "Steer" : p.pan && !p.volume ? "Pan sideways" : "Strafe"],
    ["T/G", p.id==="board" ? "Strafe camera up / down" : p.travel==="pan" ? "Pan up / down" : p.volume && "Rise / descend"], ["Q/E", p.drag && "Turn"],
    ["R/F", p.drag && "Pitch"], ["Z/C", p.roll && "Roll"],
    ["Space", p.jump && "Jump"],
    ["Shift", p.acceleration ? "Accelerate faster" : "Move faster"],
    ["X", p.travel==="pan" ? "Toggle auto-zoom" : p.id==="vehicle" ? "Toggle auto-drive" : p.autoWalk && "Toggle auto-walk"],
    ["Left drag", p.id!=="action" && p.drag],
    ["Left button", p.id==="action" && "Fire / interact"],
    ["Right drag", p.id==="action" ? "Look" : p.pan && "Pan"],
    ["Wheel", (p.zoom || p.dolly) && "Zoom"], ["Home","Reset view"]
  ].filter(([,action])=>action);
}

// Keep a flat document in front of the viewer. The offset reaches the
// point on the page under the center of the view at normal distance d.
export function documentOffset(out,yaw,pitch,d){
  return out.set(Math.tan(yaw)*d,-Math.tan(pitch)*d/Math.cos(yaw),d);
}
export const documentLimit=65*Math.PI/180;

// Integrate toward a requested velocity with a bounded change per second.
// Ground vehicles keep the same speed limit. Flight has a separate boost ceiling.
export function approachSpeed(speed, target, rate, dt, fast) {
  const step = rate * Math.max(0,dt) * (fast ? 2.5 : 1);
  return speed + Math.max(-step, Math.min(step,target-speed));
}

/** Flight boost is continuous under input, including auto-walk. Release to settle at cruise. */
export function flightSpeed(speed, cruise, dt, fast, limit=4) {
  const cap=cruise*Math.max(1,Number.isFinite(limit)?limit:4);
  return approachSpeed(speed,fast?cap:cruise,cruise,dt,fast);
}

export function controllerAxes(p, left, right, {fast=false, bank=0}={}) {
  const axis = x => Math.abs(x) > .16 ? Math.max(-1,Math.min(x,1)) : 0;
  return {x:axis(left?.x), y:-axis(left?.y), yaw:p.drag ? -axis(right?.x) : 0,
    pitch:p.drag ? -axis(right?.y) : 0, roll:p.roll ? axis(bank) : 0, fast};
}
