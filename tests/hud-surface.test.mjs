// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import {surfaceOwner,hitControl} from "../src/hud-surface.js";
import {grid,pageOf} from "../src/hud-kit.js";

test("a ray belongs only to the window selected by Halo",()=>{
  const back={x:0,y:0,w:100,h:100}, front={...back};
  const hud={ui:{windows:{back,front},order:["back","front"],focus:"front"}};
  const ray={x:60,y:60,active:true,windowKey:"back"};
  assert.equal(surfaceOwner(hud,ray,true),"back");
  assert.equal(surfaceOwner(hud,ray,false),"front");
  front.collapsed=true;
  assert.equal(surfaceOwner(hud,ray,false),"back");
  assert.equal(surfaceOwner(hud,{...ray,active:false},true),null);
  hud.overlay={contextMenu:{open:true}};
  assert.equal(surfaceOwner(hud,ray,true),null);
});
test("layout and selection agree at gutters and edges",()=>{
  const items=grid({x:0,y:0,w:108,h:100},4,2).map((b,id)=>({...b,id}));
  assert.equal(hitControl(items,49,0).id,0);
  assert.equal(hitControl(items,50,0),undefined);
  assert.equal(hitControl(items,58,55).id,3);
  assert.equal(hitControl(items,108,99),undefined);
});
test("filter and sort clamp pages and leave source order intact",()=>{
  const rows=[1,4,3,2];
  assert.deepEqual(pageOf(rows,{filter:n=>n>1,compare:(a,b)=>b-a,page:5,size:2}),{index:1,total:3,pages:2,rows:[2]});
  assert.deepEqual(rows,[1,4,3,2]);
  assert.equal(pageOf([]).index,0);
});
