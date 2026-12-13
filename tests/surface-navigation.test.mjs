// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import {createGroundNavigation,bindSurfaceDrag,panFollowTarget,surfaceAxes} from "../src/navigation/surface-navigation.js";
test("ground movement follows same-frame turns and preserves action bindings",()=>{
  let yaw=0,pitch=0;
  const nav=createGroundNavigation({look:{rotateYaw:a=>yaw+=a,rotatePitch:a=>pitch+=a,
    getYaw:()=>yaw,applyLook(){}},turnRate:Math.PI/2,workKey:true});
  const d=nav.step({dt:1,keys:{q:true,w:true,f:true,shift:true},speed:3});
  assert.ok(Math.abs(d.x+6)<1e-8&&Math.abs(d.z)<1e-8);
  assert.equal(pitch,0);
  assert.equal(surfaceAxes(new Set(["ArrowDown"]),{arrows:"look",pitch:false}).tilt,-1);
  assert.deepEqual(nav.step({blocked:true}),{x:0,z:0});
});
test("follow pan rotates with the vehicle and diagonal input stays normalized",()=>{
  const {x,y}=surfaceAxes(new Set(["keya","keyw","shiftleft"]));
  assert.ok(Math.abs(Math.hypot(x,y)-2)<1e-8);
  const offset={x:0,z:0};
  panFollowTarget(offset,{x:3,z:0},5,{forward:1,right:1});
  assert.deepEqual(offset,{x:-5,z:-5});
});
test("right drag pans without selecting, primary tap and rotation remain distinct",()=>{
  const element=new EventTarget(),events=[];
  const unbind=bindSurfaceDrag({element,pan:()=>events.push("pan"),rotate:()=>events.push("look"),tap:()=>events.push("tap")});
  function drag(button,x){
    for(const type of ["pointerdown","pointermove","pointerup"])
      element.dispatchEvent(Object.assign(new Event(type),{button,pointerId:1,clientX:type==="pointerdown"?0:x,clientY:0}));
  }
  drag(2,15);drag(0,1);drag(0,20);unbind();drag(0,20);
  assert.deepEqual(events,["pan","tap","look"]);
});
