import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compare,configure} from "./model.mjs";
const car=JSON.parse(readFileSync(new URL("recipe.json",import.meta.url)));

test("each challenge has exactly one correct choice from the simulation",()=>{
  for(const round of car.challenge.rounds){
    const {delayed}=compare(car,round);
    assert.deepEqual(round.choices.filter(x=>Math.abs(x-delayed.error)<car.tolerance),[round.speed*round.lag/1000]);
  }
});

test("one approach forks into measured and predicted stops",()=>{
  const runs=compare(car,{});
  assert.equal(runs.fork,200);
  assert.ok(Math.abs(runs.delayed.error-6)<1e-7);
  assert.ok(Math.abs(runs.predicted.error)<1e-7);
  assert.deepEqual(runs.delayed.frames.slice(0,201),runs.predicted.frames.slice(0,201));
  assert.deepEqual(compare(car,{lag:0}).delayed,runs.predicted);
});
test("parameter extremes stop, retain the prefix and replay within one tick",()=>{
  for(const speed of [6,12]) for(const brake of [1.5,4]) for(const lag of [0,1000]){
    const result=compare(car,{speed,brake,lag});
    assert.ok(Math.abs(result.predicted.error)<speed/car.hz+1e-7);
    assert.ok(Math.abs(result.delayed.error-result.lagDistance)<speed/car.hz+1e-7);
    assert.equal(result.delayed.frames.at(-1).v,0);
  }
  for(const args of ["v=0","brake=0","speed=NaN","lag=101"]) assert.throws(()=>configure(car,new URLSearchParams(args)));
});
test("a driven car can stop on the first platform and collect a fare",async()=>{
  const {startRun,drive}=await import("./model.mjs");
  let state=startRun(car);
  for(let i=0;i<400&&state.x<38;i++)state=drive(car,state,0.05,{throttle:true});
  for(let i=0;i<200&&state.v>0;i++)state=drive(car,state,0.05,{brake:true});
  assert.ok(Math.abs(state.x-60)<3, "stopped near the mill, at "+state.x);
  for(let i=0;i<200&&state.dwell>0;i++)state=drive(car,state,0.05,{});
  assert.equal(state.stop,1);
  assert.ok(state.fares>=car.route.fare);
  assert.ok(state.seen<=state.x);
});
