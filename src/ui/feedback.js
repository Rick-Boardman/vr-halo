import {createFieldDictation,speechRecognitionConstructor} from "./dictation.js";
// SPDX-License-Identifier: Apache-2.0
import {drawKeyboard} from "./keyboard.js";
// One drawing and hit list for desktop, touch, and the immersive controller ray.
const kinds = ["Suggestion", "Problem", "Praise"];
let immersive, active, configured = {};
export function feedbackIsOpen() { return Boolean(active); }

/** The endpoint a site gets when it names none: a Magna CMS site's contact submissions, same origin. */
export const DEFAULT_FEEDBACK_ENDPOINT = "/api/contact/submissions";

/**
 * Where feedback goes, for any site. Every option is optional:
 * - app: the name shown on the form and in the topic ("<app> / <kind>").
 * - endpoint: the URL the form posts its JSON to, same origin or not (DEFAULT_FEEDBACK_ENDPOINT by default).
 * - headers: fixed request headers, such as a tenant or origin header. Never a credential: they are readable in the page.
 * - site: the Magna CMS site slug, sent as `x-magna-site` when headers do not say otherwise.
 * - credentials: fetch's credentials mode (default "same-origin"; "include" for a cookie session on another origin).
 * - receipt(result): reads the reference from the response's JSON (default: submissionId, else id).
 * - submit(payload, {signal}): sends the feedback itself and resolves to its reference, in place of the POST.
 * configureFeedback merges into the page's configuration; openFeedback's own options win over both.
 */
export function configureFeedback(options = {}) {
  configured = { ...configured, ...options };
  return { ...configured };
}

/** The page's feedback settings from body attributes: data-feedback-app, -site, -endpoint, -headers (JSON), -credentials. */
export function feedbackSettingsFromPage(body = globalThis.document?.body) {
  const data = body?.dataset ?? {};
  const settings = {};
  if (data.feedbackApp) settings.app = data.feedbackApp;
  if (data.feedbackSite) settings.site = data.feedbackSite;
  if (data.feedbackEndpoint) settings.endpoint = data.feedbackEndpoint;
  if (data.feedbackCredentials) settings.credentials = data.feedbackCredentials;
  if (data.feedbackHeaders) {
    const headers = JSON.parse(data.feedbackHeaders);
    if (!headers || typeof headers !== "object" || Array.isArray(headers)) throw Error("data-feedback-headers must be a JSON object.");
    settings.headers = headers;
  }
  return settings;
}

/** The settings openFeedback uses: the page's attributes, then configureFeedback, then the call's own options. */
export function feedbackSettings(options = {}, body) {
  const settings = { ...feedbackSettingsFromPage(body), ...configured, ...options };
  const headers = { "content-type": "application/json", ...(settings.headers ?? {}) };
  if (settings.site && !Object.keys(headers).some(name => name.toLowerCase() === "x-magna-site")) headers["x-magna-site"] = settings.site;
  return {
    app: settings.app || "Feedback",
    endpoint: settings.endpoint || DEFAULT_FEEDBACK_ENDPOINT,
    headers,
    credentials: settings.credentials || "same-origin",
    receipt: settings.receipt || (result => result?.submissionId ?? result?.id),
    submit: settings.submit,
  };
}

/** Sends one feedback payload with the settings and resolves to its reference; a missing reference is an error. */
export async function sendFeedback(settings, payload, signal) {
  let reference;
  if (settings.submit) reference = await settings.submit(payload, { signal });
  else {
    const response = await fetch(settings.endpoint, { method:"POST", headers:settings.headers, credentials:settings.credentials, body:JSON.stringify(payload), signal });
    if (!response.ok) throw Error("HTTP " + response.status);
    reference = settings.receipt(await response.json());
  }
  if (reference === undefined || reference === null || reference === "") throw Error("Missing receipt");
  return String(reference);
}

export function feedbackPayload(app, kind, [name, email, message], consent) {
  if (!name.trim()) throw Error("Enter your name.");
  if (!/^\S+@[^\s@]+\.\S+$/.test(email.trim())) throw Error("Enter a valid email.");
  if ([...message.trim()].length < 20) throw Error("Write at least 20 characters.");
  if (!consent) throw Error("Allow a reply before sending.");
  return { name:name.trim(), email:email.trim(), topic:app + " / " + kind, message:message.trim(), consent };
}

// Bind once per XR manager, including apps without the full window manager.
const bound = new WeakSet();
export function bindFeedbackXR(T, renderer, scene, camera) {
  const xr = renderer?.xr;
  if (!scene || !xr?.addEventListener || bound.has(xr)) return;
  bound.add(xr);
  xr.addEventListener("sessionstart", () => {
    const session = xr.getSession();
    let last = -Infinity;
    immersive = { T, renderer, scene, camera, session };
    session.addEventListener("squeezestart", event => {
      if (event.timeStamp - last < 420 && !active && (document.body.dataset.feedbackApp || configured.app)) openFeedback();
      last = event.timeStamp;
    });
    session.addEventListener("end", () => {
      if (immersive?.session === session) { active?.(); immersive = null; }
    }, { once:true });
  });
}

function mountXR(canvas, hit, context, signal) {
  const { T, renderer, scene, session } = context;
  const camera = renderer.xr.getCamera();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const panel = new T.Mesh(new T.PlaneGeometry(1.14, 1.14 * canvas.height / canvas.width),
    new T.MeshBasicMaterial({ map, transparent:true, depthTest:false, depthWrite:false, toneMapped:false }));
  panel.renderOrder = 1000000;
  camera.getWorldPosition(panel.position);
  camera.getWorldQuaternion(panel.quaternion);
  panel.translateZ(-1.15);
  scene.add(panel);
  const ray = new T.Raycaster();
  const dot = new T.Mesh(new T.CircleGeometry(.009,16), new T.MeshBasicMaterial({
    color:0xffcc44, transparent:true, depthTest:false, depthWrite:false }));
  dot.renderOrder = panel.renderOrder + 1;
  panel.add(dot);
  function pick(source) {
    const i = Array.from(session.inputSources).indexOf(source);
    if (i < 0 || i > 1) return;
    const hand = renderer.xr.getController(i);
    hand.updateWorldMatrix(true,false);
    ray.ray.origin.setFromMatrixPosition(hand.matrixWorld);
    ray.ray.direction.set(0,0,-1).transformDirection(hand.matrixWorld);
    return ray.intersectObject(panel,false)[0]?.uv;
  }
  panel.onBeforeRender = () => {
    dot.visible = false;
    for (const source of session.inputSources) {
      const uv = pick(source);
      if (!uv) continue;
      dot.visible = true;
      dot.position.set((uv.x-.5)*1.14,(uv.y-.5)*1.14*canvas.height/canvas.width,.002);
      break;
    }
  };
  session.addEventListener("selectstart", e => {
    e.stopImmediatePropagation();
    const uv = pick(e.inputSource);
    if (uv) hit(uv.x,1-uv.y);
  }, { capture:true,signal });
  for (const type of ["select","selectend"]) session.addEventListener(type,e=>e.stopImmediatePropagation(),{capture:true,signal});
  signal.addEventListener("abort", () => {
    panel.removeFromParent();
    for (const mesh of [panel,dot]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    map.dispose();
  });
  return () => { map.needsUpdate = true; };
}

/**
 * Open in place. openFeedback(options) takes configureFeedback's options for this form; openFeedback(app, site, endpoint)
 * is the earlier form, where the site is a Magna CMS tenant slug, never a credential.
 */
export function openFeedback(appOrOptions, site, endpoint) {
  if (active) return;
  const settings = feedbackSettings(typeof appOrOptions === "object" && appOrOptions !== null ? appOrOptions
    : { ...(appOrOptions ? { app:appOrOptions } : {}), ...(site ? { site } : {}), ...(endpoint ? { endpoint } : {}) });
  const app = settings.app;
  const controller = new AbortController(), {signal} = controller;
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", app + " feedback");
  const width = immersive ? 920 : Math.min(690,innerWidth-54,(innerHeight-60)*.99);
  canvas.width = Math.floor(width);
  canvas.height = Math.floor(width*1.01);
  c.scale(canvas.width/640,canvas.height/646);
  let zones=[], kind=kinds[0], values=["","",""], field=2, consent=false, busy=false, receipt="", notice="", upper=false;
  let voiceField=2;
  const mic=createFieldDictation({
    Recognition:speechRecognitionConstructor(),
    getText:()=>values[voiceField],
    setText:text=>{values[voiceField]=text.slice(0,voiceField===2?2000:150);},
    onChange:()=>{if(!signal.aborted)draw();},
  });
  signal.addEventListener("abort",()=>mic.dispose(),{once:true});
  const close = () => { controller.abort(); dialog.remove(); active=null; };
  active = close;
  function hit(x,y) {
    const target = zones.find(([a,b,w,h])=>x*640>=a && x*640<a+w && y*646>=b && y*646<b+h);
    if (target) { target[4](); if (!signal.aborted) draw(); }
  }
  let refresh = () => {};
  if (immersive) refresh = mountXR(canvas,hit,immersive,signal);
  else {
    document.exitPointerLock?.();
    dialog.append(canvas);
    document.body.append(dialog);
    dialog.showModal();
    dialog.addEventListener("cancel",close);
    canvas.addEventListener("click",e=>hit(e.offsetX/canvas.width,e.offsetY/canvas.height));
  }
  async function send() {
    if (busy) return;
    mic.dispose();
    let data;
    try { data=feedbackPayload(app,kind,values,consent); }
    catch(error) { notice=error.message; return; }
    busy=true;
    notice="Sending…";
    try {
      receipt=await sendFeedback(settings,data,signal);
    } catch(error) {
      if (!signal.aborted) { console.error("[halo-feedback]",error.message); notice="No receipt. Check your connection before resending."; }
    } finally { busy=false; if (!signal.aborted) draw(); }
  }
  function type(key) {
    if (busy || receipt) return;
    notice="";
    const v=values[field];
    if (key==="Backspace") values[field]=[...v].slice(0,-1).join("");
    else if (key==="Tab" || key==="Enter") { mic.dispose(); field=(field+1)%3; }
    else if ([...key].length===1 && v.length<(field===2?2000:150)) values[field]+=key;
  }
  window.addEventListener("keydown",e=>{
    if (e.ctrlKey || e.metaKey) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.key==="Escape") close();
    else { type(e.key); draw(); }
  },{capture:true,signal});
  window.addEventListener("paste",e=>{
    e.preventDefault(); e.stopImmediatePropagation();
    for (const ch of e.clipboardData.getData("text").replace(/\s+/g," ")) type(ch);
    draw();
  },{capture:true,signal});
  function draw() {
    zones=[];
    c.fillStyle="#0d1b29"; c.fillRect(0,0,640,646);
    function label(text,x,y,size=21,color="#f4f6ee",w=600) {
      c.fillStyle=color; c.font="600 "+size+"px sans-serif"; c.fillText(text,x,y,w);
    }
    function button(x,y,w,h,text,run,selected=false) {
      c.fillStyle=selected?"#146465":"#263e54";
      c.fillRect(x,y,w,h);
      if (selected) { c.strokeStyle="#78ead1"; c.lineWidth=2; c.strokeRect(x,y,w,h); }
      c.textAlign="center"; label(text,x+w/2,y+h/2+7,21,"#ffffff",w-8); c.textAlign="left";
      if (!busy || run===close) zones.push([x,y,w,h,run]);
    }
    label(app+"   /   Feedback",18,36,25,"#9ae6d6",385);
    button(536,6,90,41,"Close",close);
    if (receipt) {
      label("Thank you. Feedback received.",22,207,31);
      label("Reference "+receipt,22,256,20);
      button(22,315,596,60,"Return to "+app,close,true);
      refresh(); return;
    }
    if(mic.supported)button(418,6,110,41,mic.button().label,()=>{
      notice="";voiceField=field;mic.toggle();
    },mic.snapshot().listening);
    kinds.forEach((k,i)=>button(14+i*206,56,200,44,k,()=>{kind=k;},kind===k));
    ["Name","Email","Message (20+ characters)"].forEach((name,i)=>{
      const v=values[i]+(field===i?"│":"");
      const y=109+(i===2?57:0);
      const x=i===1?322:14;
      button(x,y,i===2?612:304,i===2?111:50,"",()=>{if(field!==i)mic.dispose();field=i;},field===i);
      if (!v || v==="│") label(name+v,x+10,y+32,21,"#c3d6df");
      else if (i!==2) label(v.slice(-24),x+9,y+32,21,"white",285);
      else (v.match(/.{1,48}/gu)||[]).slice(-4).forEach((line,j)=>label(line,24,y+24+j*25,21,"white",590));
    });
    button(14,285,612,42,(consent?"[x] ":"[ ] ")+"Allow the team to contact me about this message",()=>{consent=!consent;},consent);
    label(mic.statusText() || notice || (mic.supported?"Mic uses browser speech services. Review before sending.":"Choose a field and type or tap the keys."),16,356,20,"#ffda96");
    drawKeyboard(button,type,upper,value=>{upper=value;});
    button(14,592,612,46,busy?"Sending…":"Send feedback",send,true);
    refresh();
  }
  draw();
}
