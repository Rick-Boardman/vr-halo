import test from "node:test";
import assert from "node:assert/strict";
import {createKeyboardTravel,travelPace} from "../src/input/travel.js";
test("both shifts boost all directions without diagonal or focus drift",()=>{
  const host=new EventTarget(), control=createKeyboardTravel({host});
  const send=(code,type="keydown")=>host.dispatchEvent(Object.assign(new Event(type),{code,key:code.startsWith("Shift")?"Shift":code}));
  for(const key of ["KeyW","KeyS","KeyA","KeyD"]){
    send(key);
    const {x,y}=control.read();
    assert.equal(Math.hypot(x,y),1);
    send("ShiftLeft"); send("ShiftRight"); send("ShiftLeft","keyup");
    assert.deepEqual(control.read(),{x:x*2,y:y*2});
    send("KeyD");
    assert.ok(Math.hypot(...Object.values(control.read()))<=2);
    host.dispatchEvent(new Event("blur"));
    assert.deepEqual(control.read(),{x:0,y:0});
  }
  assert.equal(travelPace({shift:true}),2);
  control.dispose();
});
