import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {createSceneRig} from "../src/rig.js";
import {navigationProfile, navigationModes, navigationHelp, controllerAxes, approachSpeed, flightSpeed} from "../src/navigation/profiles.js";
import {createGroundNavigation,nextAutoDrive} from "../src/navigation/surface-navigation.js";
import {bindProfileInput,createActionPointer} from "../src/navigation/profile-input.js";

test("action separates held fire, turn, secondary tap and cancelled drags",()=>{
  const profile=navigationProfile("action",{rightDragPan:true});
  assert.equal(profile.pan,false);
  const log=[];
  const mouse=createActionPointer({profile,primary:()=>log.push("fire"),release:()=>log.push("stop"),
    secondary:()=>log.push("tap"),rotate:(x,y)=>log.push([x,y])});
  const e=(button,buttons,clientX=0,timeStamp=0)=>({button,buttons,clientX,clientY:2,
    pointerId:1,currentTarget:{},preventDefault(){},timeStamp});
  mouse.down(e(0,1));mouse.move(e(2,3));mouse.move(e(-1,3,6));mouse.move(e(-1,3,7));
  mouse.move(e(2,1,7));assert.ok(mouse.firing());
  mouse.up(e(0,0));mouse.down(e(2,2));mouse.up(e(2,0,6,449));
  mouse.down(e(2,2));mouse.up(e(2,0,0,450));
  mouse.down(e(2,2));mouse.cancel();mouse.up(e(2,0));
  mouse.down(e(0,1));mouse.cancel();mouse.cancel();
  assert.deepEqual(log,["fire",[7,0],"stop","tap","fire","stop"]);
});

test("help and controller capabilities agree across environments",()=>{
  assert.equal(navigationModes.length,9);
  for(const id of navigationModes){
    const p=navigationProfile(id),keys=navigationHelp(p).map(([key])=>key);
    const axes=controllerAxes(p,{x:.4,y:-1},{x:.7,y:.9},{bank:.8});
    assert.equal(keys.includes("Z/C"),["flight","spatial"].includes(id));
    assert.equal(!!axes.roll,keys.includes("Z/C"));
    assert.equal(!!axes.yaw,true);
    assert.equal(keys.includes("X"),id!=="follow");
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
test("auto-drive ignores repeat, shortcuts and typing and cancels on reverse",()=>{
  const x={code:"KeyX",preventDefault(){}};
  assert.equal(nextAutoDrive(false,x),true);
  assert.equal(nextAutoDrive(true,{...x,repeat:true}),true);
  assert.equal(nextAutoDrive(true,x),false);
  assert.equal(nextAutoDrive(false,{...x,ctrlKey:true}),false);
  assert.equal(nextAutoDrive(false,{...x,target:{closest:()=>true}}),false);
  for(const code of ["KeyS","ArrowDown","Escape"])assert.equal(nextAutoDrive(true,{code}),false);
});
test("ground auto-walk toggles once, respects Shift, cancels on reverse and UI",()=>{
  const walk=createGroundNavigation({look:{getYaw:()=>0,rotateYaw(){},rotatePitch(){},applyLook(){}}});
  const step=(keys,blocked=false)=>walk.step({keys,dt:1,speed:1,blocked}).z+0;
  assert.equal(step({x:true}),-1);assert.equal(step({x:true}),-1);
  assert.equal(step({shift:true}),-2);assert.equal(step({s:true}),1);assert.equal(step({}),0);
  step({X:true});step({},true);assert.equal(step({}),0);
});
test("walking jump is opt-in, remappable and fires once per press",()=>{
  const host=new EventTarget(),element=new EventTarget();
  let jumps=0,taps=0;
  const buttons=Array.from({length:8},(_,i)=>({pressed:i===0}));
  const input=bindProfileInput({host,element,profile:navigationProfile("ground",{jump:true}),
    keys:{jump:"KeyJ"},jump:()=>jumps++,select:()=>taps++,gamepad:()=>({buttons})});
  for(const [code,repeat] of [["Space",false],["KeyJ",false],["KeyJ",true]])
    host.dispatchEvent(Object.assign(new Event("keydown"),{code,repeat}));
  assert.equal(jumps,1);
  input.read(.1); input.read(.1);
  assert.equal(jumps,2);assert.equal(taps,0);
  buttons[7]={pressed:true};input.read(.1);assert.equal(taps,1);
  input.dispose();
  assert.throws(()=>navigationProfile("flight",{jump:true}),/walking/);
});
test("document allows yaw and rejects roll, X respects focus, controller button edges fire once",()=>{
  const host=new EventTarget(),element=new EventTarget();
  let taps=0;
  const key=code=>host.dispatchEvent(Object.assign(new Event("keydown"),{code}));
  for(const id of ["document","upright"]){
    const input=bindProfileInput({element,host,profile:navigationProfile(id),select:()=>taps++,
      gamepad:()=>({buttons:[{pressed:true}],axes:[0,0,0,0]})});
    key("KeyX");key("KeyZ");key("KeyQ");
    const read=input.read(.1);
    assert.equal(read.auto,true);assert.equal(read.roll,0);
    if(id==="document")assert.ok(read.yaw>0);
    host.dispatchEvent(new Event("blur"));assert.equal(input.read(.1).auto,false);
    input.dispose();
  }
  assert.equal(taps,2);
});
