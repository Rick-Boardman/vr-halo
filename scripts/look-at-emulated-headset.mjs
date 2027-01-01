// Emulated headset (IWER): the chat-panel example's own HUD Enter VR opens an immersive-vr session; a controller
// ray picks HUD windows; ending the session restores the desktop. Not a physical headset.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installEmulatedHeadset, enterVr, exitVr, hudWindowPoint, aimController, pullTrigger, clearShot, headsetColorAt } from '../testing/emulated-headset.mjs';
import { frames, hudWindow, shownHudWindows, hudToClient, hudRowPoint, hotbarSlotPoint } from '../testing/hud-pointing.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png' };

function step(label, ok, detail = '') {
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${label.padEnd(58)} ${detail}`);
  if (!ok) throw new Error(`failed at: ${label}`);
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  let filePath = path.join(root, decodeURIComponent(url.pathname));
  if (!filePath.startsWith(root)) return void response.writeHead(403).end('outside the repo');
  try {
    if ((await stat(filePath)).isDirectory()) filePath = path.join(filePath, 'index.html');
  } catch {
    return void response.writeHead(404).end('not found');
  }
  response.writeHead(200, { 'content-type': TYPES[path.extname(filePath)] ?? 'application/octet-stream' });
  createReadStream(filePath).pipe(response);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
console.log(`Looking at the emulated headset — ${origin}/examples/chat-panel/`);

const { chromium } = await import('playwright');
// Use the native Windows ANGLE backend for XR. SwiftShader sometimes reports
// a framebuffer resolve loop inside Chromium when ending the emulated session.
const browser = await chromium.launch({ args: process.platform === 'win32'
  ? ['--use-gl=angle', '--use-angle=d3d11']
  : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await installEmulatedHeadset(context, { from: root });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
// SwiftShader's own GL performance notes ("GPU stall due to ReadPixels") are the software renderer, not the app.
page.on('console', (message) => {
  if ((message.type() === 'error' || message.type() === 'warning') && !/GL Driver Message/.test(message.text())) errors.push(`${message.type()}: ${message.text()}`);
});
const runtime = 'globalThis.__haloChatExample';
try {
  await page.goto(`${origin}/examples/chat-panel/`);
  await page.waitForFunction(() => globalThis.__haloChatExample?.hudSystem, null, { timeout: 30000 });
  await frames(page, 10);

  // Desktop pointing helpers: a row and a hotbar slot land on Halo's own UI hit test.
  const overUi = (p) => page.evaluate(({ x, y }) => globalThis.__haloChatExample.hudSystem.isClientPointOverUi(x, y), p);
  const row = await hudRowPoint(page, runtime, 'help', /roll/i);
  step('hudRowPoint finds a help row by its text', row.found, row.found ? row.text : JSON.stringify(row.rows));
  const rowClient = await hudToClient(page, runtime, row);
  const helpWin = await hudWindow(page, runtime, 'help');
  step('the row point is inside its window and over the UI', row.y > helpWin.y && row.y < helpWin.y + helpWin.h && await overUi(rowClient), JSON.stringify(rowClient));
  const slot = await hotbarSlotPoint(page, runtime, /\S/);
  step('hotbarSlotPoint finds a slot over the hotbar', !!slot && await overUi(slot), JSON.stringify(slot && { index: slot.index, x: Math.round(slot.x), y: Math.round(slot.y) }));
  const shown = await shownHudWindows(page, runtime);
  step('shownHudWindows lists the open windows', shown.windows.some((w) => w.key === 'help'), shown.windows.map((w) => w.key).join(', '));

  // A tall window of pressable rows, to aim at precisely in the headset.
  await page.evaluate(() => {
    const { hudSystem } = globalThis.__haloChatExample;
    globalThis.__pressedRows = [];
    // Between the table and help windows, above the hotbar: covering none of them.
    hudSystem.createWindow('tall-list', { title: 'Tall list', x: 486, y: 16, w: 310, h: 690, scrollable: false });
    hudSystem.setWindowLines('tall-list', Array.from({ length: 30 }, (_, i) => ({ text: `Row ${i + 1}`, onClick: () => globalThis.__pressedRows.push(i + 1) })));
  });
  await frames(page, 6);

  await enterVr(page, runtime);
  const presenting = await page.evaluate(() => {
    const { renderer, hudSystem } = globalThis.__haloChatExample;
    return { three: renderer.xr.isPresenting, hud: hudSystem.hud.xr.presenting, session: !!renderer.xr.getSession() };
  });
  step('the HUD Enter VR opens an immersive-vr session', presenting.three && presenting.hud && presenting.session, JSON.stringify(presenting));

  const keys = await page.evaluate(() => {
    const hud = globalThis.__haloChatExample.hudSystem.hud;
    return hud.ui.order.filter((key) => { const w = hud.ui.windows[key]; return w && !w.hidden && Number(w.y) > -1000 && key !== 'xr'; });
  });
  step('the example shows HUD windows in the headset', keys.length >= 2, keys.join(', '));
  for (const key of keys.slice(0, 2).reverse()) {
    const point = await hudWindowPoint(page, runtime, key, { v: 0.6 });
    step(`a ray from the HUD root meets ${key}`, point.onWindow, JSON.stringify(point));
    await aimController(page, runtime, point, { from: { x: 0.2, y: 1.45, z: -0.1 } });
    await pullTrigger(page);
    const front = await page.evaluate(() => globalThis.__haloChatExample.hudSystem.hud.ui.order.at(-1));
    step(`the trigger on ${key} brings it to the front`, front === key, `front ${front}`);
  }

  // Rows near the bottom of a tall window are hit exactly: the point is placed on the window's own mesh.
  // In the headset the HUD is laid out smaller with larger rows, so row 15 is near the bottom of what shows.
  for (const wanted of [15, 3]) {
    const row = await hudRowPoint(page, runtime, 'tall-list', new RegExp(`^Row ${wanted}$`));
    step(`row ${wanted} shows in the headset`, row.found, row.found ? '' : JSON.stringify(row.rows));
    const at = await hudWindowPoint(page, runtime, 'tall-list', { u: row.u, v: row.v });
    await aimController(page, runtime, at, { from: { x: 0.2, y: 1.45, z: -0.1 } });
    await pullTrigger(page);
  }
  const pressed = await page.evaluate(() => globalThis.__pressedRows);
  step('the trigger on a row of a tall window presses exactly that row', pressed.join() === '15,3', JSON.stringify(pressed));

  const helpPoint = await hudWindowPoint(page, runtime, 'help', { v: 0.6 });
  const shot = await clearShot(page, runtime, [{ id: 'help', world: [helpPoint.x, helpPoint.y, helpPoint.z] }], { idKey: 'windowKey' });
  step('clearShot finds an uncovered point on a HUD window', shot?.id === 'help', JSON.stringify(shot));

  // A world mesh between the viewer and a panel must not hide the panel or take its trigger.
  await page.evaluate(() => { globalThis.__pressedRows = []; });
  const blockedRow = 9;
  const blocked = await hudRowPoint(page, runtime, 'tall-list', new RegExp(`^Row ${blockedRow}$`));
  step(`row ${blockedRow} is there to aim at through a world mesh`, blocked.found, blocked.found ? '' : JSON.stringify(blocked.rows));
  const blockedAt = await hudWindowPoint(page, runtime, 'tall-list', { u: blocked.u, v: blocked.v });
  await aimController(page, runtime, blockedAt, { from: { x: 0.2, y: 1.45, z: -0.1 } });
  const between = await page.evaluate(async (at) => {
    const THREE = await import('three');
    const { renderer, hudSystem } = globalThis.__haloChatExample;
    const P = new THREE.Vector3(at.x, at.y, at.z);
    const cam = renderer.xr.getCamera();
    const eye = cam.isArrayCamera ? cam.cameras[0] : cam;
    const H = new THREE.Vector3().setFromMatrixPosition(eye.matrixWorld);
    const controller = renderer.xr.getController(1);
    const C = controller.getWorldPosition(new THREE.Vector3());
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.8),
      new THREE.MeshBasicMaterial({ color: 0xff00ff, toneMapped: false, side: THREE.DoubleSide, depthTest: true, depthWrite: true }),
    );
    mesh.name = 'halo-test-world-in-front';
    mesh.frustumCulled = false;
    const place = (origin) => {
      const dir = P.clone().sub(origin);
      const dist = dir.length();
      dir.multiplyScalar(1 / dist);
      mesh.position.copy(origin).addScaledVector(dir, Math.min(0.65, dist * 0.3));
      mesh.lookAt(origin);
      mesh.updateMatrixWorld(true);
    };
    place(H);
    let scene = hudSystem.hud.root;
    while (scene.parent) scene = scene.parent;
    scene.add(mesh);
    const raycaster = new THREE.Raycaster();
    const along = (origin) => {
      const direction = P.clone().sub(origin).normalize();
      raycaster.set(origin, direction);
      const hit = raycaster.intersectObject(mesh, false)[0];
      return { hit: hit?.distance ?? null, panel: origin.distanceTo(P) };
    };
    let eyeRay = along(H);
    let hand = along(C);
    // The hand sits off the eye ray. If that ray misses, seat the mesh on the hand's ray and grow it.
    if (!(hand.hit != null && hand.hit + 0.02 < hand.panel)) {
      mesh.scale.set(2.2, 2.2, 1);
      place(C);
      eyeRay = along(H);
      hand = along(C);
    }
    hudSystem.setXrSceneRayTest((origin, direction) => {
      raycaster.set(origin, direction);
      const hit = raycaster.intersectObject(mesh, false)[0];
      return hit ? hit.distance : null;
    });
    globalThis.__haloWorldInFront = mesh;
    const blocks = (ray) => ray.hit != null && ray.hit + 0.02 < ray.panel;
    return {
      blocksEye: blocks(eyeRay), blocksController: blocks(hand),
      eyeHit: eyeRay.hit, eyePanel: eyeRay.panel, handHit: hand.hit, handPanel: hand.panel,
    };
  }, blockedAt);
  step('a world mesh sits between the viewer and the panel, and on the controller ray', between.blocksEye && between.blocksController, JSON.stringify(between));
  const covered = await headsetColorAt(page, runtime, blockedAt);
  const magenta = (c) => c.r > 200 && c.b > 200 && c.g < 80;
  await page.evaluate(() => { globalThis.__haloWorldInFront.visible = false; });
  const uncovered = await headsetColorAt(page, runtime, blockedAt);
  await page.evaluate(() => { globalThis.__haloWorldInFront.visible = true; });
  const close = (a, b) => Math.abs(a.r - b.r) < 16 && Math.abs(a.g - b.g) < 16 && Math.abs(a.b - b.b) < 16;
  step('the panel stays visible in front of that mesh', !magenta(covered) && close(covered, uncovered), `covered ${JSON.stringify(covered)} uncovered ${JSON.stringify(uncovered)}`);
  const depth = await page.evaluate(() => {
    let testing = 0, seen = 0;
    globalThis.__haloChatExample.hudSystem.hud.root.traverse((object) => {
      const list = Array.isArray(object.material) ? object.material : (object.material ? [object.material] : []);
      for (const material of list) { seen += 1; if (material.depthTest) testing += 1; }
    });
    return { testing, seen };
  });
  step('HUD materials are not testing scene depth while the mesh is in front', depth.seen > 0 && depth.testing === 0, JSON.stringify(depth));
  await pullTrigger(page);
  const pressedThrough = await page.evaluate(() => globalThis.__pressedRows);
  step('the trigger belongs to the panel, not the nearer world mesh', pressedThrough.join() === String(blockedRow), JSON.stringify(pressedThrough));
  await page.evaluate(() => {
    const mesh = globalThis.__haloWorldInFront;
    mesh?.removeFromParent();
    mesh?.geometry?.dispose();
    mesh?.material?.dispose();
    globalThis.__haloWorldInFront = null;
    globalThis.__haloChatExample.hudSystem.setXrSceneRayTest(null);
  });

  // A hidden window is parked off the layout and not drawn; its collider must not take the ray where it lies.
  await page.evaluate(() => globalThis.__haloChatExample.hudSystem.setWindowHidden('tall-list', true));
  await frames(page, 4);
  const parked = await page.evaluate(async () => {
    const THREE = await import('three');
    const mesh = globalThis.__haloChatExample.hudSystem.hud.objects.windows['tall-list'].hit;
    mesh.updateWorldMatrix(true, false);
    mesh.geometry.computeBoundingBox();
    const centre = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
    const at = mesh.localToWorld(centre);
    return { x: at.x, y: at.y, z: at.z };
  });
  const parkedPoint = await hudWindowPoint(page, runtime, 'tall-list', { v: 0.5 });
  step('hudWindowPoint says a hidden window is not there to aim at', parkedPoint.onWindow === false, JSON.stringify(parkedPoint));
  await aimController(page, runtime, parked, { from: { x: 0.2, y: 1.45, z: -0.1 } });
  await frames(page, 4);
  const rayOnParked = await page.evaluate(() => globalThis.__haloChatExample.hudSystem.hud.vrPointer.controllerRay1WindowKey);
  step('a hidden window does not take the controller ray', rayOnParked !== 'tall-list', `ray on ${rayOnParked}`);
  await page.evaluate(() => globalThis.__haloChatExample.hudSystem.setWindowHidden('tall-list', false));
  await frames(page, 4);

  await exitVr(page, runtime);
  const after = await page.evaluate(() => {
    const { renderer, hudSystem } = globalThis.__haloChatExample;
    const hud = hudSystem.hud;
    const inView = Object.entries(hud.ui.windows).filter(([, w]) => !w.hidden && Number(w.y) > -1000)
      .every(([, w]) => w.x >= 0 && w.y >= 0 && w.x < hud.layoutW && w.y < hud.layoutH);
    return { presenting: renderer.xr.isPresenting, hud: hud.xr.presenting, inView };
  });
  step('ending the session restores the desktop HUD in view', !after.presenting && !after.hud && after.inView, JSON.stringify(after));
  step('nothing threw or warned in the page', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');
  console.log('DONE');
} finally {
  await browser.close();
  server.close();
}
