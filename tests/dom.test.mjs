import test from "node:test";
import assert from "node:assert/strict";
import {createDomView} from "@rb/halo/dom";

test("DOM view updates text and geometry without graphics globals or duplicate writes", () => {
  const writes = [];
  const node = {style:{}, setAttribute:(...args)=>writes.push(args)};
  const root = {querySelectorAll:s=>s ? [node] : []};
  const binding = {selector:"g",read:f=>f.x,attribute:"x"};
  const view = createDomView(root,[binding,{selector:"p",read:f=>f.title},{...binding,attribute:"visible"}]);
  const state = {x:0,title:"<b>plain text</b>"};
  view.render(state);
  assert.equal(node.textContent,state.title);
  assert.equal(node.style.display,"none");
  view.render(state);
  view.render({...state,x:3});
  assert.equal(node.style.display,"");
  view.dispose();
  view.render({...state,x:4});
  assert.deepEqual(writes,[["x","0"],["x","3"]]);
  assert.throws(()=>createDomView(root,[{...binding,selector:""}]),/binding/);
  assert.throws(()=>createDomView(root,[{...binding,attribute:"onclick"}]),/Unsupported/);
});
