// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import test from "node:test";
import { rowBounds, findVisibleLineIndex } from "../src/hud-row-hit.js";

test("skin inset and wrapped rows survive window movement", () => {
  const w = {x:20,y:72,w:360,h:400};
  const objects = {_rowBounds:{left:26,top:26,width:290,height:348}};
  const rows = [{rowTopPx:0,rowHeightPx:24},{rowTopPx:24,rowHeightPx:48}];
  for (const y of [72,144]) {
    w.y = y;
    const {contentY,contentW} = rowBounds(w,objects,28,10);
    assert.equal(contentW,290);
    for (const [dy,expected] of [[25,-1],[49,0],[50,1],[97,1],[98,-1]])
      assert.equal(findVisibleLineIndex(rows,y+dy-contentY,24),expected);
  }
  assert.equal(rowBounds(w,{},28,10).contentY,182);
});
