import test from "node:test";
import assert from "node:assert/strict";
import {drawKeyboard} from "../src/ui/keyboard.js";
test("controller and touch targets fit a narrow panel and shift case",()=>{
  let upper=false,keys=new Map(),typed=[];
  const draw=()=>drawKeyboard((x,y,w,h,k,fn)=>{
    assert.ok(x>=0 && x+w<=520 && y+h<=250 && h>0);
    keys.set(k,fn);
  },k=>typed.push(k),upper,v=>upper=v,0,0,520,50);
  draw();keys.get("Shift")();draw();keys.get("A")();keys.get("Space")();keys.get("Backspace")();
  assert.deepEqual(typed,["A"," ","Backspace"]);
});
