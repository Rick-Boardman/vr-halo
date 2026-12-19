// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { basename } from "node:path";
import { chromium } from "playwright";
import { serve } from "./serve.mjs";
import { stageHud } from "./stage-hud.mjs";

const stage = await stageHud();
const { server, origin } = await serve(process.cwd());
let browser;
try {
  assert.match((await fetch(origin + "/scripts/serve.mjs")).headers.get("content-type"), /javascript/);
  browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    const url = response.url();
    if (response.status() >= 400 || url.startsWith(origin + "/src/")) errors.push(url);
  });
  // Reuse the example's peer import map and canvas, without its Halo bootstrap.
  await page.route("**/examples/chat-panel/main.js", route =>
    route.fulfill({ contentType: "text/javascript", body: "// Standalone host" }));
  await page.goto(origin + "/examples/chat-panel/");
  const hit = await page.evaluate(async url => {
    const THREE = await import("three");
    const { createHudSystem } = await import(url);
    const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector("canvas") });
    renderer.setSize(innerWidth, innerHeight);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
    scene.add(camera);
    const hud = createHudSystem({ THREE, renderer, scene, camera, uiPreset: "minimal" });
    const over = () => hud.isClientPointOverUi(440, 312);
    const before = over();
    const win = hud.createWindow("station", { title: "Station", x: 360, y: 300, w: 340, h: 200 });
    hud.setWindowLines("station", ["Next stop: Cordova"]);
    const draw = () => {
      renderer.render(scene, camera);
      hud.update(1 / 60);
      hud.renderDebugOverlay();
    };
    draw();
    const visible = over();
    hud.setWindowHidden("station", true);
    draw();
    const hidden = over();
    hud.setWindowHidden("station", false);
    draw();
    renderer.setAnimationLoop(draw);
    window.host = { renderer, scene, camera, hud, win };
    return [before, visible, hidden, over()];
  }, "/dist/" + basename(stage) + "/src/hud-system.js");
  assert.deepEqual(hit, [false, true, false, true]);
  await page.mouse.move(440, 312);
  await page.mouse.down();
  await page.mouse.move(540, 392, { steps: 8 });
  await page.mouse.up();
  const result = await page.evaluate(() => {
    const { renderer, scene, camera, hud, win } = window.host;
    renderer.setAnimationLoop(null);
    const moved = win.x > 360 && win.y > 300;
    const removed = hud.destroyWindow("station");
    hud.dispose();
    renderer.render(scene, camera);
    const live = !renderer.getContext().isContextLost();
    renderer.dispose();
    return { moved, removed, live };
  });
  assert.deepEqual(result, { moved: true, removed: true, live: true });
  assert.deepEqual(errors, []);
  console.log("Standalone HUD window hit, drag, removal and host rendering passed");
} finally {
  await browser?.close();
  server.close();
}
