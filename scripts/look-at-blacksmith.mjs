// SPDX-License-Identifier: Apache-2.0
import {chromium} from "playwright";
import {serve} from "./serve.mjs";
import {installEmulatedHeadset,pullTrigger} from "../testing/emulated-headset.mjs";
import assert from "node:assert/strict";

const target=process.argv[2];
const local=target?.startsWith("https://") ? null : await serve(target??process.cwd());
const url=local ? local.origin+(target?"/":"/examples/blacksmith/") : target;
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const res=await fetch(new URL("app.mjs",url));
  assert.ok(res.ok && /javascript/.test(res.headers.get("content-type")), "module MIME");
  for(const mobile of [true,false]){
    const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:960},hasTouch:mobile,isMobile:mobile});
    if(!mobile){
      await installEmulatedHeadset(ctx);
      await ctx.addInitScript(()=>window.addEventListener("DOMContentLoaded",()=>{
        const request=navigator.xr.requestSession.bind(navigator.xr);
        navigator.xr.requestSession=async(...args)=>window.__labSession=await request(...args);
      }));
    }
    const page=await ctx.newPage();
    const errors=[],scripts=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.request().resourceType()==="script")scripts.push(r.url());if(!r.ok()&&r.status()>=400)errors.push(String(r.status())+" "+new URL(r.url()).pathname)});
    page.setDefaultTimeout(18000);
    await page.goto(url);
    await page.waitForSelector("#strike:enabled");
    assert.match(await page.innerText("nav"),/SHOP SHIFT/);
    assert.match(await page.innerText("#orderName"),/HORSESHOE/);
    assert.equal(await page.locator("canvas").count(),0);
    assert.ok(!scripts.some(s=>s.includes("/three/")));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const click=id=>mobile?page.tap("#"+id):page.click("#"+id);
    if(local)await page.screenshot({path:".scratchpad/forge-"+mobile+".png",fullPage:true});
    await click("steady");
    await click("audio");
    assert.equal(await page.innerText("#audio"),"Sound on");
    for(let i=0;i<5;i++){
      await page.locator("#reheat").dispatchEvent("pointerdown");
      await page.waitForTimeout(200);
      await page.locator("#reheat").dispatchEvent("pointerup");
      const aim=Number((await page.innerText("#goal")).match(/(\d+)%/)[1]);
      await page.locator("#power").evaluate((slider,value)=>{
        slider.value=value;slider.dispatchEvent(new Event("input"));
      },aim);
      if(i===2){
        await click("space");
        await page.waitForSelector("#world canvas");
        if(local)await page.screenshot({path:".scratchpad/forge-model-"+mobile+".png",fullPage:true});
      }
      if(i===4)await click("flat");
      await click("strike");
      await page.waitForFunction(count=>document.querySelector("#progress").textContent.startsWith(count+" /"),i+1);
      if(i<4)await page.waitForSelector("#next:enabled");
    }
    await page.waitForSelector("#sell:enabled");
    await click("sell");
    await page.waitForFunction(()=>/LEAF SPRING/.test(document.querySelector("#orderName").textContent));
    assert.match(await page.innerText("#purse"),/Purse [1-9]/);
    await click("reset");
    assert.match(await page.innerText("#orderName"),/HORSESHOE/);
    await click("steady");
    if(!mobile){
      await page.locator("h1").click();
      await page.keyboard.press("ArrowRight");
      assert.match(await page.innerText("#zone"),/Zone 2/);
      await page.keyboard.press("Space");
      await page.waitForSelector("#next:enabled");
      assert.match(await page.innerText("#progress"),/^1 /);
      await click("reset");
      await click("vr");
      await page.waitForFunction(()=>document.querySelector("#world").dataset.immersive==="yes");
      await pullTrigger(page,{hand:"left"});
      await page.waitForFunction(()=>document.querySelector("#zone").textContent.startsWith("Zone 2"));
      await pullTrigger(page);
      await page.waitForFunction(()=>document.querySelector("#progress").textContent.startsWith("1 /"));
      await page.evaluate(()=>window.__labSession.end());
      await page.waitForFunction(()=>document.querySelector("#world").dataset.immersive==="no");
    }
    assert.deepEqual(errors,[]);
    assert.equal(await page.innerText("#error"),"");
    console.log(mobile?"Touch":"Desktop and emulated Quest 3","passed",url);
    await ctx.close();
  }
}finally{await browser.close();local?.server.close()}
