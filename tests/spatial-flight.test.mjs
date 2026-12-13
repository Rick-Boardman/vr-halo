// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createDesktopNavigationControls } from "../src/navigation/desktop-navigation-controls.js";

test("flight look continues at a fixed cursor and right drag uses local up", t => {
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const domElement = Object.assign(new EventTarget(), {style:{}, clientHeight:500});
  const player = new THREE.Group();
  let yaw = 0;
  const controls = createDesktopNavigationControls({
    THREE, renderer:{domElement,xr:{}}, player, spatialFlight:true, rightDragPan:true,
    rotateYaw:d => yaw+=d, rotatePitch:()=>{}, applyLook:()=>{},
    getQuaternion:q=>q.setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI/2)
  });
  const start = {button:0,pointerId:1,pointerType:"mouse",clientX:0,clientY:0};
  controls._onPointerDown(start);
  controls._onPointerMove({...start,clientX:50});
  document.pointerLockElement=domElement;
  document.exitPointerLock=()=>{document.pointerLockElement=null;};
  document.dispatchEvent(new Event("pointerlockchange"));
  const before=yaw;
  controls._onPointerMove({...start,clientX:50,movementX:50,movementY:0});
  assert.ok(yaw < before);
  controls._onPointerUpOrCancel(start);
  assert.equal(document.pointerLockElement,null);
  controls._onPointerDown({...start,button:2});
  controls._onPointerMove({...start,clientY:50});
  assert.ok(player.position.x < 0 && Math.abs(player.position.y)<1e-6);
  controls.dispose();
});
