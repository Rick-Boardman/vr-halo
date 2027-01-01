import {chromium} from "playwright";
import {serve} from "./serve.mjs";
import assert from "node:assert/strict";
import {navigationModes} from "../src/navigation/profiles.js";
const {server,origin}=await serve(process.cwd());
let browser;
try {
  assert.match((await fetch(origin+"/scripts/serve.mjs")).headers.get("content-type"),/javascript/);
  browser=await chromium.launch({args:["--enable-unsafe-swiftshader"]});
  const page=await browser.newPage();
  const errors=[];
  page.on("pageerror",e=>{console.error(e.message);errors.push(e.message);});
  await page.goto(origin+"/examples/navigation/");
  const canvas=page.locator("canvas");
  const pose=async()=>JSON.parse(await canvas.getAttribute("data-pose"));
  await page.waitForSelector("canvas[data-pose]",{timeout:6000});
  for(const mode of [...navigationModes,"shell"]) {
    await page.selectOption("#mode",mode);
    await page.waitForTimeout(240);
    const initial=await pose();
    if(mode==="action"){
      await page.mouse.move(690,280);await page.mouse.down();
      await page.mouse.move(760,290);await page.waitForTimeout(180);
      assert.equal((await pose()).heading,initial.heading);
      await page.mouse.down({button:"right"});await page.mouse.move(840,290,{steps:3});
      await page.mouse.up({button:"right"});await page.waitForTimeout(200);
      const turned=await pose();
      assert.notEqual(turned.heading,initial.heading);
      assert.deepEqual(turned.position,initial.position);
      await page.mouse.up();
      await page.mouse.click(840,290,{button:"right"});
      assert.equal(await page.locator("#status").textContent(),"Blue paint");
    }
    await page.mouse.move(690,280);await page.mouse.down();await page.mouse.move(810,210,{steps:3});await page.mouse.up();
    await page.keyboard.down("z");await page.keyboard.down("w");await page.waitForTimeout(380);
    await page.keyboard.up("z");await page.keyboard.up("w");await page.waitForTimeout(150);
    const end=await pose();
    console.log(mode,end.heading,end.roll,end.position);
    assert.notDeepEqual(initial.position,end.position);
    if(mode==="document")assert.notEqual(end.heading,0);
    if(mode==="ground")assert.equal(end.position[1],initial.position[1]);
    if(["spatial","flight"].includes(mode))assert.ok(Math.abs(end.roll)>.01);
    else assert.ok(Math.abs(end.roll)<.001);
    await page.keyboard.press("x");await page.waitForTimeout(200);
    assert.equal((await pose()).auto,mode!=="follow");
    if(mode==="vehicle"){
      assert.ok((await pose()).speed>0);
      await page.keyboard.press("s");await page.waitForTimeout(200);
      assert.equal((await pose()).auto,false);
    }
    if(mode==="board"||mode==="document"){
      assert.ok(end.range<initial.range);
      assert.ok((await pose()).range<end.range);
      await page.keyboard.down("s");await page.waitForTimeout(310);await page.keyboard.up("s");
      await page.waitForTimeout(170);
      const stopped=await pose();
      assert.equal(stopped.auto,false);
      await page.keyboard.down("t");await page.waitForTimeout(300);await page.keyboard.up("t");
      const panned=await pose();
      assert.equal(panned.range,stopped.range);
      assert.notDeepEqual(panned.position,stopped.position);
      if(mode==="board")assert.ok(panned.position[1]>stopped.position[1]);
    }
    if(mode==="flight"){
      await page.keyboard.down("Shift");
      await page.waitForFunction(()=>JSON.parse(document.querySelector("canvas").dataset.pose).speed===32,null,{timeout:15000});
      await page.keyboard.up("Shift");
    }
    if(process.env.HALO_SCREENSHOTS)await page.screenshot({path:".scratchpad/"+mode+".png"});
  }
  await page.locator("#distance").press("End");
  assert.equal(await page.locator("#meters").textContent(),"8.00 m");
  await page.waitForTimeout(240);
  const parked=await pose();
  await page.locator("#lean").press("End");await page.waitForTimeout(240);
  const leaning=await pose();
  assert.deepEqual(leaning.panel,parked.panel);
  assert.deepEqual(leaning.position,parked.position);
  assert.notDeepEqual(leaning.eye,parked.eye);
  await page.check("#face");await page.waitForTimeout(240);
  assert.notDeepEqual((await pose()).facing,leaning.facing);
  assert.deepEqual((await pose()).panel,parked.panel);
  await page.locator("#angle").press("End");await page.waitForTimeout(240);
  assert.notDeepEqual((await pose()).panel,parked.panel);
  await page.selectOption("#mode","side");
  const state=()=>page.locator(".side-view").getAttribute("data-state");
  for(const key of ["e","d","d","e"])await page.keyboard.press(key);
  assert.equal(await state(),"5,4,6,true");
  for(const key of "wddwddddd")await page.keyboard.press(key);
  assert.equal(await state(),"13,3,6,true");
  await page.click("#reset");
  assert.equal(await state(),"3,4,4,false");
  await page.selectOption("#mode","ground");
  assert.equal(await page.locator(".side-view").count(),0);
  assert.deepEqual(errors,[]);
}finally{await browser?.close();server.close();}
