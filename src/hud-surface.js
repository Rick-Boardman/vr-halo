// SPDX-License-Identifier: Apache-2.0
// Opt-in content for an existing Halo window. Its pose, ray intersection,
// chrome, window order, controller arbitration and XR session stay with Halo.
import { HUD_WINDOW_TITLE_HEIGHT_PX as title } from "./hud-layout-policy.js";

export function surfaceOwner(hud, p, xr) {
  if (!p || hud.overlay?.contextMenu?.open) return null;
  if (xr) return p.active ? p.windowKey : null;
  const { windows, order, focus } = hud.ui;
  const stack = [...order].reverse();
  const drag = stack.find(k => windows[k]?.dragging || windows[k]?.resizing);
  for (const key of [drag, focus, ...stack]) {
    const w = windows[key];
    if (w && !w.hidden && p.x >= w.x && p.x < w.x+w.w && p.y >= w.y &&
        p.y < w.y+(w.collapsed ? title : w.h)) return key;
  }
  return null;
}

export function hitControl(items, x, y) {
  return items.findLast(b => x >= b.x && x < b.x+b.w && y >= b.y && y < b.y+b.h);
}

// Controls are declared in logical window-content pixels by draw(). Commands
// run on release over the original control. A slider alone captures a drag.
export function createHudSurface({ THREE, hudSystem, renderer, key, draw, revision = () => 0,
  inset = 5, keys = globalThis.window, pixelRatio = 2 }) {
  const { hud } = hudSystem;
  if (typeof draw !== "function" || !key) throw new TypeError("HUD surface requires a window key and draw callback");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const layer = new THREE.Object3D();
  const material = new THREE.MeshBasicMaterial({ transparent:true, toneMapped:false, depthTest:false, depthWrite:false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);
  mesh.frustumCulled = false;
  mesh.name = "halo-surface:" + key;
  layer.add(mesh);
  layer.visible = false;
  let items = [], signature, texture, disposed = false, lastDown = false, pressed = false;
  let capture, hover, focus, previousMode, menu, redraw = true, animationUntil = 0;
  const pointer = () => renderer.xr.isPresenting ? hud.vrPointer : hud.pointer;
  const win = () => hud.ui.windows[key];
  const invalidate = () => { redraw = true; };
  function clear() {
    capture = hover = focus = undefined;
    pressed = false;
    layer.visible = false;
    invalidate();
  }
  function prepare() {
    if (disposed) return;
    if (previousMode !== renderer.xr.isPresenting) {
      clear();
      previousMode = renderer.xr.isPresenting;
      lastDown = !!pointer()?.down;
    }
    const p = pointer();
    pressed = !!p?.justPressed || (!!p?.down && !lastDown);
    lastDown = !!p?.down;
    menu = !!hud.overlay?.contextMenu?.open;
  }
  function activate(item, xy) {
    if (!item || item.disabled) return;
    item.press?.(xy);
    invalidate();
  }
  function keydown(event) {
    if (disposed || !layer.visible || hud.ui.focus !== key || hud.overlay?.contextMenu?.open ||
        event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
        event.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName)) return;
    const enabled = items.filter(i => !i.disabled);
    if (!enabled.length) return;
    const index = enabled.findIndex(i => i.id === focus);
    const current = enabled[index];
    const code = event.key;
    if (code === "Tab" || code === "ArrowUp" || code === "ArrowDown") {
      const back = event.shiftKey || code === "ArrowUp";
      focus = enabled[index < 0 ? (back ? enabled.length-1 : 0) :
        (index+(back ? -1 : 1)+enabled.length)%enabled.length].id;
    } else if (current && (code === "Enter" || code === " ")) {
      if (!event.repeat) activate(current);
    } else if (current?.adjust && (code === "ArrowLeft" || code === "ArrowRight")) {
      current.adjust(code === "ArrowLeft" ? -1 : 1);
    } else if (current?.input && current.input(event)) {
      // The field accepted this key.
    } else return;
    event.preventDefault();
    event.stopImmediatePropagation();
    invalidate();
  }
  keys?.addEventListener("keydown",keydown,true);
  function afterHud() {
    if (disposed) return;
    const w = win(), host = hud.objects.windows[key];
    if (!host || !w || w.hidden || w.collapsed || w.y < -1000 ||
        !hudSystem.placeWindowContent(layer,key)) { clear(); return; }
    if (layer.parent !== hud.plane) hud.plane.add(layer);
    layer.visible = true;
    const left = inset, top = title + inset;
    const width = Math.floor(w.w-2*inset), height = Math.floor(w.h-top-inset);
    if (width < 1 || height < 1) { clear(); return; }
    mesh.scale.set(width,height,1);
    mesh.position.set(left+width/2,-top-height/2,.001);
    mesh.renderOrder = host._renderOrderBase + 21;
    const now = performance.now();
    const p = pointer(), xr = !!renderer.xr.isPresenting;
    const owns = !menu && surfaceOwner(hud,p,xr) === key && !w.resizing && !w.dragging;
    const x = p?.x-w.x-left, y = p?.y-w.y-top;
    const rev = revision(), next = [width,height,rev,xr].join("|");
    if (next !== signature) {
      capture = undefined;
      signature = next;
      invalidate();
    }
    const hit = owns ? hitControl(items,x,y) : undefined;
    if (hover !== hit?.id) { hover = hit?.id; invalidate(); }
    if (pressed) {
      capture = hit && !hit.disabled ? hit.id : undefined;
      focus = capture;
      invalidate();
    }
    pressed = false;
    if (capture != null) {
      const held = items.find(i => i.id === capture);
      const xy = held && { x:(x-held.x)/held.w, y:(y-held.y)/held.h };
      if (menu || (xr && !owns)) capture = undefined;
      else if (held?.drag && !held.disabled && Number.isFinite(x)) {
        held.drag(xy);
        invalidate();
      }
      if (!p?.down) {
        const from = capture;
        capture = undefined;
        if (from != null && hit?.id === from && !held?.drag) activate(hit,xy);
        else if (from != null && hit?.drop && !hit.disabled) hit.drop(from);
        invalidate();
      }
    }
    if (!redraw && !animationUntil) return;
    if (now >= animationUntil) animationUntil = 0;
    redraw = false;
    const ratio = Math.min(pixelRatio,2048/Math.max(width,height));
    const cw = Math.max(1,Math.round(width*ratio)), ch = Math.max(1,Math.round(height*ratio));
    if (!texture || canvas.width !== cw || canvas.height !== ch) {
      texture?.dispose();
      canvas.width = cw; canvas.height = ch;
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      material.map = texture;
      material.needsUpdate = true;
    }
    context.setTransform(cw/width,0,0,ch/height,0,0);
    context.clearRect(0,0,width,height);
    const boxes = [];
    function register(box) {
      if (!box.id || boxes.some(i => i.id === box.id)) throw new Error("Missing or duplicate HUD control: "+box.id);
      boxes.push(box);
    }
    context.save();
    try {
      draw({ ctx:context,width,height,register,hover,focus,held:capture,now,
        animate:ms => { animationUntil = now+ms; } });
    } finally { context.restore(); }
    items = boxes;
    texture.needsUpdate = true;
  }
  function bounds(id) {
    const b = items.find(i => i.id === id), w = win();
    if (!layer.visible || !w || !b) return null;
    return { x:w.x+inset+b.x, y:w.y+title+inset+b.y, w:b.w, h:b.h };
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    clear();
    items = [];
    keys?.removeEventListener("keydown",keydown,true);
    layer.removeFromParent();
    texture?.dispose();
    material.dispose();
    mesh.geometry.dispose();
  }
  return { prepare, afterHud, dispose, invalidate, bounds };
}
