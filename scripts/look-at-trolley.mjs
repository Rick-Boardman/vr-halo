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
    await page.waitForSelector("#run:enabled");
    assert.equal(await page.locator("canvas").count(),0);
    assert.equal(scripts.some(s=>s.includes("/three/")),false);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const click=id=>mobile?page.tap("#"+id):page.click("#"+id);
    await click("run");
    await page.waitForFunction(()=>Number(document.querySelector("#time").value)>2);
    await click("run");
    await page.locator("#time").press("End");
    assert.match(await page.innerText("#result"),/6.0 m long.*On target/);
    await page.locator("#lag").press("Home");
    await page.locator("#time").press("End");
    assert.match(await page.innerText("#result"),/On target.*On target/);
    const download=page.waitForEvent("download");
    await click("save");
    const file=await download;
    const {readFile}=await import("node:fs/promises");
    const saved=JSON.parse(await readFile(await file.path(),"utf8"));
    assert.equal(saved.config.lag,0);
    assert.deepEqual(saved.drivers.predicted.frames,saved.drivers.delayed.frames);
    await click("share");
    assert.equal(new URL(page.url()).searchParams.get("lag"),"0");
    await page.reload();
    await page.waitForSelector("#run:enabled");
    assert.equal(await page.inputValue("#lag"),"0");
    await click("reset");
    if(local){
      await page.locator("#time").evaluate(n=>{n.value=172;n.dispatchEvent(new Event("input"))});
      await page.screenshot({path:".scratchpad/lab-"+mobile+".png",fullPage:true});
      if(!mobile)await page.locator("#art").screenshot({path:".scratchpad/river-line.png"});
    }
    await click("space");
    await page.waitForSelector("#world canvas");
    await click("run");
    await page.waitForFunction(()=>document.querySelector("#run").textContent==="Pause");
    await click("run");
    if(local)await page.screenshot({path:".scratchpad/model-"+mobile+".png"});
    if(!mobile){
      await click("flat");
      await click("vr");
      await page.waitForFunction(()=>document.querySelector("#world").dataset.immersive==="yes");
      await pullTrigger(page,{hand:"left"});
      await page.waitForFunction(()=>document.querySelector("#lag").value==="800");
      await pullTrigger(page);
      await page.waitForFunction(()=>Number(document.querySelector("#time").value)>1);
      await page.evaluate(()=>window.__labSession.end());
      await page.waitForFunction(()=>document.querySelector("#world").dataset.immersive==="no");
    }
    await click("flat");
    await page.waitForSelector("#art");
    await page.goto(new URL("?day=1",url).href);
    for(const [index,choice] of [4,6,9].entries()){
      await page.locator("#choices").getByText(choice+" m",{exact:true}).click();
      await click("run");
      assert.ok(await page.locator("#choices button").first().isDisabled());
      await page.waitForFunction(n=>document.querySelector("#result").textContent.includes("Score "+n+"/3"),index+1);
      await click("run");
    }
    assert.match(await page.innerText("#prompt"),/Round 1/);
    await click("play");
    assert.ok(await page.locator("#lag").isEnabled());
    assert.deepEqual(errors,[]);
    console.log(mobile?"Touch":"Desktop and emulated Quest 3","passed",url);
    await ctx.close();
  }
}finally{await browser.close();local?.server.close()}
