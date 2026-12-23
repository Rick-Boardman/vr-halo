// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { serve } from "./serve.mjs";
import { frames, hudToClient } from "../testing/hud-pointing.mjs";
import { installEmulatedHeadset,enterVr,exitVr,hudWindowPoint,aimController,pullTrigger } from "../testing/emulated-headset.mjs";

const {server,origin}=await serve(process.cwd());
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader"]});
try {
  const runtime="globalThis.station";
  for(const phone of [false,true]){
    const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:800},hasTouch:phone,isMobile:phone});
    if(!phone)await installEmulatedHeadset(context,{from:process.cwd()});
    const page=await context.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    assert.match((await page.request.get(origin+"/scripts/serve.mjs")).headers()["content-type"],/javascript/);
    await page.goto(origin+"/examples/hud-gallery/");
    await page.waitForFunction(()=>globalThis.station?.panel.bounds("Research"),null,{timeout:10000}).catch(e=>{throw Error(errors.join(",")||e.message)});
    await frames(page,8);
    const pick=async id=>{
      const at=await page.evaluate(id=>{
        const {panel,hudSystem}=station;
        const box=panel.bounds(id);
        if (!box)throw Error("Missing control: "+id);
        const w=hudSystem.hud.ui.windows.station;
        const x=box.x+box.w/2,y=box.y+box.h/2;
        return {x,y,u:(x-w.x)/w.w,v:(y-w.y)/w.h};
      },id);
      if(await page.evaluate(()=>station.renderer.xr.isPresenting)){
        const target=await hudWindowPoint(page,runtime,"station",at);
        assert.ok(target.onWindow);
        await aimController(page,runtime,target);
        await frames(page,5);
        await pullTrigger(page);
      }else{
        const p=await hudToClient(page,runtime,at);
        if(phone)await page.touchscreen.tap(p.x,p.y);
        else await page.mouse.click(p.x,p.y);
      }
      await frames(page,5);
    };
    await page.screenshot({path:".scratchpad/"+(phone?"touch":"station")+".png"});
    await pick("Water");
    assert.equal(await page.evaluate(()=>station.state.count),1);
    await pick("Research");
    await pick("Mining");
    assert.equal(await page.evaluate(()=>station.learned.size),0);
    await pick("Survey");
    assert.equal(await page.evaluate(()=>station.learned.has("Survey")),true);
    if(!phone){
      await enterVr(page,runtime);
      await frames(page,6);
      await pick("Mining");
      assert.equal(await page.evaluate(()=>station.learned.has("Mining")),true);
      await exitVr(page,runtime);
      await frames(page,6);
      assert.equal(await page.evaluate(()=>station.learned.size),2);
    }
    await pick("Power");
    await pick("scale");
    assert.ok(await page.evaluate(()=>station.state.scale>1));
    assert.deepEqual(errors,[]);
    console.log("PASS",phone?"touch":"desktop, controller, XR exit");
    await context.close();
  }
} finally {
  await browser.close();server.close();
}
