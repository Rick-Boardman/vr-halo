import test from "node:test";
import assert from "node:assert/strict";
import {feedbackPayload} from "../src/ui/feedback.js";
test("feedback needs valid fields and explicit consent",()=>{
  const data=["Ada","ada@example.org","My suggestion for the town centre."];
  const submit=(fields,consent=true)=>feedbackPayload("Town","Suggestion",fields,consent);
  assert.equal(submit(data).topic,"Town / Suggestion");
  assert.throws(()=>submit(data,false),/reply/);
  for (const index of [0,1,2]) assert.throws(()=>submit(data.with(index,"")));
});
