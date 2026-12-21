import test from "node:test";
import assert from "node:assert/strict";
import {gridMotion} from "../src/navigation/grid-step.js";

test("logical steps are atomic and camera transitions cannot skip walls",()=>{
  const g=gridMotion({duration:1});
  assert.equal(g.step(1,0,()=>false),false);
  g.step(0,-1);
  assert.equal(g.cell.facing,3);
  assert.equal(g.sample(.5).yaw,Math.PI/4);
  assert.equal(g.step(1,0,()=>true),false);
  g.sample(.5);
  assert.ok(g.step(1,0,(_,next)=>next.x===-1));
  assert.equal(g.sample(1).x,-1);
  assert.throws(()=>g.step(1,1));
  const instant=gridMotion({duration:0});
  instant.step(-1,0,()=>true);
  assert.equal(instant.sample().z,1);
});
