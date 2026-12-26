import test from "node:test";
import assert from "node:assert/strict";
import {vehicleProfile,createSubjectFollow,createChaseReturn,createPedals,turnToward} from "../src/controls/index.js";

test("follow preserves an off-centre sightseeing angle through a turn",()=>{
  const f=createSubjectFollow(),p={x:2,y:5,z:7},target={x:1,y:1,z:0};
  f.track(p,target,{x:0,y:0,z:0});
  p.z=10;
  f.track(p,target,{x:3,y:1,z:0},Math.PI/2);
  assert.ok(Math.abs(p.x-13)<1e-6&&Math.abs(p.z+2)<1e-6&&p.y===6);
  assert.ok(Math.abs(target.x-3)<1e-6&&target.z===-1);
  assert.equal(vehicleProfile("track","follow").recenter,false);
});
test("chase waits, eases on the short arc and stops on new input",()=>{
  const blend=createChaseReturn();
  assert.equal(blend(.75,false),0);
  const t=blend(.1,false);
  assert.ok(t>0&&t<.1);
  assert.ok(turnToward(3,-3,t)>3);
  assert.equal(blend(.1,true),0);
  assert.equal(blend(3,false),1);
});
test("braking across zero requires release before reverse",()=>{
  const read=createPedals();
  assert.ok(read(-1,5).brake && read(-1,0).brake);
  read(0,0);
  assert.equal(read(-1,0).power,-1);
  assert.equal(read(-1,0,false).power,0);
});
