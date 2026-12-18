import test from "node:test";
import assert from "node:assert/strict";
import {createDiagnostics, runScenario, startAnimationLoop, renderHudFrame} from "@rb/halo";
import {profileBindings} from "@rb/halo/src/navigation/profile-input.js";
import {applyLook} from "@rb/halo/src/environment.js";
import {Color, AmbientLight, DirectionalLight} from "three";

test("loop captures unclamped XR intervals and phases, preserves spike after wrap", async () => {
  let time = 0, delta = .05, tick, selected = null;
  const diagnostics = createDiagnostics({capacity:2,hz:90,now:()=>time});
  const remove = diagnostics.provide("pick",()=>selected);
  const renderer = {setAnimationLoop(f){tick=f;}, xr:{isPresenting:true}, render(){time+=4;}};
  const Timer = class { update(){} getDelta(){return delta;} };
  startAnimationLoop({diagnostics, renderer, THREE:{Timer},maxDelta:.01,onFrame(payload){
    assert.ok(payload.dt<=.01);
    renderHudFrame({...payload, renderer, scene:{}, camera:{}, hudSystem:{update(){time+=2;}}});
  }});
  tick();
  delta=.01;
  const options = {tick,inspect:diagnostics.snapshot,actions:{select:id=>selected=id},
    checks:{picked:s=>s.providers.pick==="node",never:()=>false}};
  await runScenario([{action:"select",args:"node"},{assert:"picked"},{frames:2},{budget:11}],options);
  const s=diagnostics.snapshot();
  assert.equal(s.frames.length,2);
  assert.equal(s.lastSpike.frames[0].intervalMs,50);
  assert.equal(s.frames[0].cpu.hud,2);
  assert.equal(s.frames[0].cpu.render,4);
  remove();
  assert.deepEqual(diagnostics.snapshot().providers,{});
  await assert.rejects(runScenario([{wait:"never"}],{...options,maxFrames:1}),/frame budget/);
  await assert.rejects(runScenario([{budget:5}],options),/p95/);
});
test("GPU queries resolve later, discard disjoint timings and release on teardown",()=>{
  let disjoint=false, released=0;
  const gl={getExtension:()=>({TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2}),
    QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4,getParameter:()=>disjoint,
    getQueryParameter:(_,key)=>key===3?true:2500000,
    createQuery:()=>({}),beginQuery(){},endQuery(){},deleteQuery(){released++;}};
  const d=createDiagnostics({gl});
  const frame=()=>d.record({},10,()=>{});
  frame();
  frame();
  disjoint=true;
  frame();
  assert.equal(d.snapshot().frames[0].gpuMs,2.5);
  assert.equal(d.snapshot().frames[1].gpuMs,undefined);
  d.dispose();
  assert.equal(released,3);
  assert.throws(frame,/disposed/);
});

test("context bindings and lighting",()=>{
  assert.throws(()=>profileBindings({}, {left:"KeyD"}),/conflict/);
  assert.equal(profileBindings({}, {left:"ArrowLeft"}).resolve("ArrowLeft"),"KeyA");
  const sun=new DirectionalLight();
  applyLook("night",{sky:new Color(),ambient:new AmbientLight(),sun});
  assert.equal(sun.intensity,.45);
});
