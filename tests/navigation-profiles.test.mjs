import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {createSceneRig} from "../src/rig.js";
import {navigationProfile, navigationModes, navigationHelp, controllerAxes, approachSpeed, flightSpeed} from "../src/navigation/profiles.js";
import {createGroundNavigation} from "../src/navigation/surface-navigation.js";
import {bindProfileInput} from "../src/navigation/profile-input.js";

test("help and controller capabilities agree across environments",()=>{
  assert.equal(navigationModes.length,8);
  for(const id of navigationModes){
    const p=navigationProfile(id),keys=navigationHelp(p).map(([key])=>key);
    const axes=controllerAxes(p,{x:.4,y:-1},{x:.7,y:.9},{bank:.8});
    assert.equal(keys.includes("Z/C"),["flight","spatial"].includes(id));
    assert.equal(!!axes.roll,keys.includes("Z/C"));
    assert.equal(!!axes.yaw,id!=="document");
    assert.equal(keys.includes("X"),["document","board","ground","upright","spatial","flight"].includes(id));
    assert.ok(keys.includes("Shift"));
  }
  assert.throws(()=>navigationProfile("typo"),RangeError);
});
test("upright stops before crossing either pole even with large deltas",()=>{
  const {look}=createSceneRig({THREE:T,renderer:{xr:{}},aspect:1,pitchMode:"clamp"});
  for(const sign of [1,-1]){
    look.rotateYaw(.33);look.rotatePitch(sign*5);look.applyLook();
    assert.ok(sign*look.getPitch()>1.5);
    assert.ok(Math.abs(look.getRoll())<1e-6);
  }
});
test("flight boost builds beyond cruise, is bounded and settles after release",()=>{
  let speed=8;
  for(let i=0;i<100;i++){
    const next=flightSpeed(speed,8,.05,true);
    assert.equal(next,Math.min(32,speed+1));
    speed=next;
  }
  assert.equal(flightSpeed(speed,8,.5,false),28);
  assert.equal(flightSpeed(speed,8,5,false),8);
  assert.equal(flightSpeed(8,8,4,true,2),16);
});
test("vehicle shift changes acceleration without raising the cap",()=>{
  assert.ok(approachSpeed(0,6,2,.1,true)>approachSpeed(0,6,2,.1,false));
  for(const fast of [true,false])assert.equal(approachSpeed(5,6,2,1,fast),6);
});
test("ground auto-walk toggles once, respects Shift, cancels on reverse and UI",()=>{
  const walk=createGroundNavigation({look:{getYaw:()=>0,rotateYaw(){},rotatePitch(){},applyLook(){}}});
  const step=(keys,blocked=false)=>walk.step({keys,dt:1,speed:1,blocked}).z+0;
  assert.equal(step({x:true}),-1);assert.equal(step({x:true}),-1);
  assert.equal(step({shift:true}),-2);assert.equal(step({s:true}),1);assert.equal(step({}),0);
  step({X:true});step({},true);assert.equal(step({}),0);
});
test("document rejects rotation, X respects focus, controller button edges fire once",()=>{
  const host=new EventTarget(),element=new EventTarget();
  let taps=0;
  const key=code=>host.dispatchEvent(Object.assign(new Event("keydown"),{code}));
  for(const id of ["document","upright"]){
    const input=bindProfileInput({element,host,profile:navigationProfile(id),select:()=>taps++,
      gamepad:()=>({buttons:[{pressed:true}],axes:[0,0,1,0]})});
    key("KeyX");key("KeyZ");key("KeyQ");
    const read=input.read(.1);
    assert.equal(read.auto,true);assert.equal(read.roll,0);
    if(id==="document")assert.equal(read.yaw,0);
    host.dispatchEvent(new Event("blur"));assert.equal(input.read(.1).auto,false);
    input.dispose();
  }
  assert.equal(taps,2);
});
