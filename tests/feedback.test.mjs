import test from "node:test";
import assert from "node:assert/strict";
import {feedbackPayload} from "../src/ui/feedback.js";
test("feedback accepts a message alone and replies require an email and opt-in",()=>{
  const data=["Ada","ada@example.org","My suggestion for the town centre."];
  const submit=(fields,consent=true)=>feedbackPayload("Town","Suggestion",fields,consent);
  assert.equal(submit(data).topic,"Town / Suggestion");
  assert.equal(submit(data,false).consent,false);
  assert.equal(submit(["","",data[2]]).consent,false);
  assert.equal(submit(data).consent,true);
  assert.throws(()=>submit(data.with(1,"invalid")));
  assert.throws(()=>submit(data.with(2,"")));
});

import {configureFeedback,feedbackSettings,sendFeedback,DEFAULT_FEEDBACK_ENDPOINT} from "../src/ui/feedback.js";
const page=data=>({dataset:data});
test("a page with only a site keeps the Magna contact default",()=>{
  const s=feedbackSettings({},page({feedbackApp:"Town",feedbackSite:"netciv"}));
  assert.equal(s.app,"Town");
  assert.equal(s.endpoint,DEFAULT_FEEDBACK_ENDPOINT);
  assert.equal(s.headers["x-magna-site"],"netciv");
  assert.equal(s.credentials,"same-origin");
});
test("any site names its own endpoint and headers, from attributes or code",()=>{
  const fromPage=feedbackSettings({},page({feedbackApp:"Board",feedbackEndpoint:"https://feedback.example.com/in",feedbackHeaders:'{"x-tenant":"a"}',feedbackCredentials:"include"}));
  assert.equal(fromPage.endpoint,"https://feedback.example.com/in");
  assert.deepEqual(fromPage.headers,{"content-type":"application/json","x-tenant":"a"});
  assert.equal(fromPage.credentials,"include");
  try {
    configureFeedback({app:"Graph",endpoint:"/api/feedback",headers:{"x-origin":"o"}});
    const s=feedbackSettings({},page({feedbackApp:"Ignored",feedbackSite:"netciv"}));
    assert.equal(s.app,"Graph");
    assert.equal(s.endpoint,"/api/feedback");
    assert.equal(s.headers["x-origin"],"o");
    assert.equal(feedbackSettings({app:"Call"},page({})).app,"Call");
  } finally { configureFeedback({app:undefined,endpoint:undefined,headers:undefined}); }
  assert.throws(()=>feedbackSettings({},page({feedbackHeaders:"[1]"})),/JSON object/);
});
test("sending posts the payload and reads the receipt; a host may submit itself",async()=>{
  const calls=[];
  const real=globalThis.fetch;
  globalThis.fetch=async(url,init)=>{calls.push([url,init]);return {ok:true,json:async()=>({id:"t-1"})};};
  try {
    const s=feedbackSettings({endpoint:"/in",headers:{"x-a":"b"}},page({}));
    assert.equal(await sendFeedback(s,{message:"m"}),"t-1");
    assert.equal(calls[0][0],"/in");
    assert.equal(calls[0][1].headers["x-a"],"b");
    assert.equal(JSON.parse(calls[0][1].body).message,"m");
    globalThis.fetch=async()=>({ok:true,json:async()=>({})});
    await assert.rejects(sendFeedback(s,{}),/Missing receipt/);
    globalThis.fetch=async()=>({ok:false,status:403});
    await assert.rejects(sendFeedback(s,{}),/HTTP 403/);
  } finally { globalThis.fetch=real; }
  const own=feedbackSettings({submit:async payload=>"ref-"+payload.topic},page({}));
  assert.equal(await sendFeedback(own,{topic:"x"}),"ref-x");
});
