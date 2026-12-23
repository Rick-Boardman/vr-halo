import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";

// A fitted view stays fitted when its pane changes size, until someone moves it (owner, 2026-11-08: a workflow in a
// taller, narrower pane was cut off at both sides).
let observed = null;
globalThis.ResizeObserver = class { constructor(callback) { observed = callback; } observe() {} disconnect() {} };
globalThis.window = { addEventListener() {}, removeEventListener() {} };
const { createFlatSceneViewportControls } = await import("../src/navigation/flat-scene-viewport-controls.js");

function view(width, height, extra={}) {
  const listeners = {};
  const dom = { clientWidth: width, clientHeight: height, addEventListener: (name, fn) => { listeners[name] = fn; }, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: dom.clientWidth, height: dom.clientHeight }), setPointerCapture() {}, releasePointerCapture() {} };
  const camera = new THREE.PerspectiveCamera(60, width / height);
  const rig = { player: new THREE.Object3D() };
  const look = { setYaw() {}, setPitch() {}, applyLook() {} };
  const controls = createFlatSceneViewportControls({ THREE, renderer: { domElement: dom, xr: {} }, camera, rig, look, flatPlane: "xy", minDistance: 1, ...extra });
  return { dom, controls, listeners,rig,camera };
}
const wide = new THREE.Box3(new THREE.Vector3(-50, -2, 0), new THREE.Vector3(50, 2, 0));
const resize = (v, width, height) => { v.dom.clientWidth = width; v.dom.clientHeight = height; observed(); };

test("a fit follows the pane when it changes shape", () => {
  const v = view(1600, 800);
  v.controls.fitBounds(wide, { padding: 1.1 });
  const before = v.controls.getDistance();
  resize(v, 800, 1000);
  assert.ok(v.controls.getDistance() > before * 2, "a narrower pane moves back to keep the width in view");
  const aspect = 0.8;
  const halfWidth = Math.tan(Math.PI / 6) * aspect * v.controls.getDistance();
  assert.ok(halfWidth >= 55 - 1e-6, "the whole width is in view");
});

test("document background and Q turn in place and zoom along the view",()=>{
  const {controls,rig}=view(800,600,{profile:"document"});
  const start=rig.player.position.clone();
  const mouse={pointerType:"mouse",button:0,clientX:10,clientY:20,pointerId:4};
  assert.equal(controls.turnBackground({...mouse,shiftKey:true}),null);
  controls.turnBackground(mouse)({...mouse,clientX:90,clientY:5});
  const aimed=controls.cloneTarget();
  assert.ok(aimed.x>0 && aimed.y>0);
  assert.ok(start.distanceTo(rig.player.position)<1e-9);
  controls.setDistance(controls.getDistance()/2);
  assert.ok(rig.player.position.distanceTo(start.lerp(aimed,.5))<1e-9);
  controls.travelKey({code:"KeyQ",preventDefault(){}});
  controls.updateTravel(.05);
  assert.ok(controls.getTarget().x<aimed.x);
  assert.equal(controls.getTarget().z,0);
  controls.dispose();
});

test("board T follows tilted camera up and zoom keeps the new height",()=>{
  const {controls}=view(800,600,{flatPlane:"xz",board:true,pitchRad:-1,yawRad:Math.PI/2});
  controls.travelKey({code:"KeyT",preventDefault(){}});
  controls.updateTravel(.05);
  assert.ok(controls.getTarget().x<0);
  assert.ok(controls.getTarget().y>0);
  assert.ok(Math.abs(controls.getTarget().x/controls.getTarget().y+Math.tan(1))<1e-9);
  assert.ok(Math.abs(controls.getTarget().z)<1e-8);
  const before=controls.cloneTarget(),distance=controls.getDistance();
  const anchor={anchorClientPoint:true,clientX:650,clientY:450};
  controls.setDistance(distance/2,anchor);
  assert.equal(controls.getTarget().y,before.y);
  controls.setDistance(distance,anchor);
  assert.ok(before.distanceTo(controls.getTarget())<1e-8);
  controls.dispose();
});

for(const mode of [{board:true},{profile:"document"}]){
  test("auto zoom respects the limit and reverse in "+JSON.stringify(mode),()=>{
    const {controls}=view(800,600,mode);
    const press=(code,repeat=false)=>controls.travelKey({code,repeat,preventDefault(){}});
    controls.setDistance(2);
    const target=controls.cloneTarget();
    press("KeyX");press("KeyX",true);
    controls.updateTravel(.05);
    assert.ok(controls.getDistance()<2);
    for(let i=0;i<20;i++)controls.updateTravel(.05);
    assert.equal(controls.getDistance(),1);
    controls.setDistance(2);
    controls.updateTravel(.05);
    assert.equal(controls.getDistance(),2);
    press("KeyX");press("KeyS");
    controls.updateTravel(.05);
    assert.ok(controls.getDistance()>2);
    assert.deepEqual(controls.getTarget(),target);
    controls.dispose();
  });
}

test("editor boards reserve Shift selection and move in screen axes",()=>{
  let angle=0;
  const {controls}=view(800,600,{pitchRad:0,onBoardTurn:d=>angle+=d});
  const mouse={pointerType:"mouse",button:0,clientX:100,pointerId:7};
  assert.equal(controls.turnBackground({...mouse,shiftKey:true}),null);
  assert.equal(controls.turnBackground({...mouse,button:2}),null);
  controls.turnBackground(mouse)({...mouse,clientX:200});
  assert.equal(angle,35);
  controls.travelKey({code:"KeyT",preventDefault(){}});
  controls.updateTravel(.05);
  assert.ok(controls.getTarget().y>0);
  assert.equal(controls.getTarget().z,0);
  controls.dispose();
});

test("off-center board orbit pins the pressed ground point through yaw and pitch",()=>{
  const events={};
  const original=window.addEventListener;
  window.addEventListener=(name,fn)=>{events[name]=fn;};
  const pose={};
  const look={setYaw(y){pose.y=y;},setPitch(x){pose.x=x;},applyLook(){}};
  const {controls,rig,camera,listeners}=view(800,600,{flatPlane:"xz",board:{orbitAtPointer:true},pitchRad:-Math.PI/2,look});
  window.addEventListener=original;
  try{
    controls.setTarget(new THREE.Vector3(3,0,16));
    const press={pointerId:1,button:0,pointerType:"mouse",clientX:540,clientY:375,preventDefault(){}};
    const point=()=>{
      camera.position.copy(rig.player.position);
      camera.rotation.set(pose.x,pose.y,0,"YXZ");
      camera.updateMatrixWorld();
      const ray=new THREE.Raycaster();
      ray.setFromCamera({x:.35,y:-.25},camera);
      return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),new THREE.Vector3());
    };
    const start=point();
    listeners.pointerdown(press);
    for(const [clientX,clientY] of [[542,375],[665,375],[709,510],[410,440]]){
      events.pointermove({...press,clientX,clientY});
      assert.ok(start.distanceTo(point())<1e-7);
    }
    assert.ok(Math.abs(pose.y)>.5 && pose.x>-1.4);
    events.pointerup(press);
  }finally{controls.dispose();}
});

test("left orbit holds the same pivot and W follows a quarter turn", async () => {
  const { createKeyboardTravel } = await import("../src/input/travel.js");
  const events = {};
  const host = { addEventListener(k, fn) { events[k] = fn; }, removeEventListener() {} };
  const camera = new THREE.PerspectiveCamera();
  const player = new THREE.Group();
  player.add(camera);
  camera.rotation.order = "YXZ";
  const look = {setYaw(y){camera.rotation.y=y;},setPitch(x){camera.rotation.x=x;},applyLook(){}};
  const controls = createFlatSceneViewportControls({ THREE, renderer:{domElement:host,xr:{}},
    camera, rig:{player}, look, orbitButton:0 });
  controls.setViewAngles(Math.PI/2,-1);
  const target = controls.cloneTarget();
  const forward = camera.getWorldDirection(new THREE.Vector3());
  assert.ok(player.position.clone().addScaledVector(forward,controls.getDistance()).distanceTo(target)<1e-6);
  const travel = createKeyboardTravel({host});
  events.keydown({code:"KeyW", preventDefault(){}});
  travel.pan(camera,target,3,false);
  assert.ok(Math.abs(target.x+3)<1e-6 && Math.abs(target.z)<1e-6);
  travel.dispose();
  controls.dispose();
});

test("once the view is moved it stays where it was put", () => {
  const v = view(1600, 800);
  v.controls.fitBounds(wide);
  v.controls.setDistance(40);
  resize(v, 800, 1000);
  assert.equal(v.controls.getDistance(), 40);
  v.controls.fitBounds(wide);
  v.controls.setTarget(new THREE.Vector3(3, 0, 0));
  const placed = v.controls.getDistance();
  resize(v, 1600, 800);
  assert.equal(v.controls.getDistance(), placed);
  assert.equal(v.controls.getTarget().x, 3);
});

test("an application's offset is kept when the view fits again", () => {
  const v = view(1600, 800);
  v.controls.fitBounds(wide, { shiftX: -0.22 });
  assert.ok(Math.abs(v.controls.getTarget().x - -22) < 1e-6);
  resize(v, 900, 900);
  assert.ok(Math.abs(v.controls.getTarget().x - -22) < 1e-6);
});
