// SPDX-License-Identifier: Apache-2.0
import {chromium} from "playwright";
import {serve} from "./serve.mjs";
import {installEmulatedHeadset,pullTrigger} from "../testing/emulated-headset.mjs";
import assert from "node:assert/strict";

const target=process.argv[2];
const local=target?.startsWith("https://") ? null : await serve(target??process.cwd());
const url=local ? local.origin+(target?"/":"/examples/trolley/") : target;
const browser=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const res=await fetch(new URL("app.mjs",url));
  assert.ok(res.ok && /javascript/.test(res.headers.get("content-type")), "module MIME");
  for(const mobile of [true,false]){
    const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:960},hasTouch:mobile,isMobile:mobile});
    const page=await ctx.newPage();
    const errors=[],scripts=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.request().resourceType()==="script")scripts.push(r.url());if(!r.ok()&&r.status()>=400)errors.push(String(r.status())+" "+new URL(r.url()).pathname)});
    page.setDefaultTimeout(25000);
    await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
    await page.goto(url);
    await page.waitForSelector("#play");
    assert.match(await page.innerText("h1"),/River Line/);
    assert.equal(await page.locator("canvas").count(),0);
    assert.equal(scripts.some(s=>s.includes("/three/")),false);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const click=id=>mobile?page.tap("#"+id):page.click("#"+id);
    // The simulation caps a frame at 50 ms. Drive it by simulated time so
    // slow software rendering cannot run out the wall clock while braking.
    await page.clock.pauseAt(new Date('2026-01-01T01:00:00Z'));
    await click("play");
    await page.locator("#go").dispatchEvent("pointerdown");
    await page.clock.runFor(4000);
    assert.ok(parseFloat(await page.innerText("#truth"))>20);
    await page.locator("#go").dispatchEvent("pointerup");
    await page.locator("#brake").dispatchEvent("pointerdown");
    await page.clock.runFor(4200);
    assert.match(await page.innerText("#speed"),/^0\.0 /);
    await page.locator("#brake").dispatchEvent("pointerup");
    await page.clock.resume();
    const stop=await page.innerText("#truth");
    assert.ok(parseFloat(stop)>=40, "the cab moved under the player's power, stopped at "+stop);
    await click("space");
    await page.waitForSelector("#world canvas");
    assert.ok(await page.locator("#world canvas").evaluate(canvas => canvas.width > 0 && canvas.height > 0));
    await click("flat");
    await click("reset");
    assert.match(await page.innerText("#nextStop"),/Mill/);
    assert.deepEqual(errors,[]);
    console.log(mobile?"Touch":"Desktop","passed",url);
    await ctx.close();
  }
  {
    const ctx=await browser.newContext({viewport:{width:1440,height:960}});
    await installEmulatedHeadset(ctx);
    await ctx.addInitScript(()=>window.addEventListener("DOMContentLoaded",()=>{
      const request=navigator.xr.requestSession.bind(navigator.xr);
      navigator.xr.requestSession=async(...args)=>window.__labSession=await request(...args);
    }));
    const page=await ctx.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.setDefaultTimeout(25000);
    await page.goto(url);
    await page.click("#play");
    await page.click("#vr");
    await page.waitForFunction(()=>document.querySelector("#world").dataset.immersive==="yes");
    await pullTrigger(page,{hand:"left"});
    await page.waitForFunction(()=>parseFloat(document.querySelector("#truth").textContent)>2);
    await pullTrigger(page);
    await page.evaluate(()=>window.__labSession.end());
    await page.waitForFunction(()=>document.querySelector("#world").dataset.immersive==="no");
    await page.click("#flat");
    await page.click("#reset");
    assert.match(await page.innerText("#nextStop"),/Mill/);
    assert.deepEqual(errors,[]);
    console.log("Emulated Quest 3","passed",url);
    await ctx.close();
  }
}finally{await browser.close();local?.server.close()}
