import {createDomView} from "../../src/dom.js";
import {startRun,drive} from "./model.mjs";

const el=id=>document.getElementById(id);
const report=e=>{el("notice").textContent=e.message;};
const recipe=await fetch("./recipe.json").then(r=>{if(!r.ok)throw Error("Missing recipe");return r.json()}).catch(e=>{report(e);throw e});
const origin=214, scale=2.2;
function draw(id,tag,props,text=""){
  const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [k,v] of Object.entries(props))node.setAttribute(k,v);
  node.textContent=text;
  el(id).append(node);
}
for(let i=0;i<76;i++){
  const x=i*13.5, size=.42+.44*Math.sin(i*23)**2+.64*Math.abs(i-38)/38;
  draw("forest","use",{href:"#fir",transform:"translate("+x+" "+(263+9*Math.sin(i/12))+") scale("+size+")"});
}
for(let i=0;i<5;i++)draw("poles","use",{href:"#pole",transform:"translate("+(56+225*i)+" 300)"});
for(let m=0;m<=320;m+=40)draw("scale","text",{x:origin+scale*m,y:345,"text-anchor":"middle"},m+" m");

const place=x=>"translate("+(origin+Math.min(x,340)*scale)+" 298)";
const view=createDomView(document,[
  {selector:"#observed",attribute:"transform",read:f=>place(f.x)},
  {selector:"#prediction",attribute:"transform",read:f=>place(f.seen)},
  {selector:"#mark",attribute:"transform",read:f=>"translate("+(origin+scale*f.seen)+" 0)"},
  {selector:"#clock",read:f=>f.clock.toFixed(1)+" s"},
  {selector:"#speed",read:f=>f.v.toFixed(1)+" m/s"},
  {selector:"#seen",read:f=>f.seen.toFixed(1)+" m"},
  {selector:"#truth",read:f=>f.x.toFixed(1)+" m"},
  {selector:"#riders",read:f=>String(f.riders)},
  {selector:"#fares",read:f=>String(f.fares)},
  {selector:"#nextStop",read:f=>recipe.route.stops[f.stop]?.name??"Done"},
  {selector:"#runState",read:f=>f.done?(f.stop>=recipe.route.stops.length?"Shift closed":"Run over"):f.dwell?"Boarding":playing?"Rolling":"Waiting"}
]);
let state=startRun(recipe),playing=false,world,flat=true,input={throttle:false,brake:false},last=0;
function paint(){
  view.render(state);
  world?.render({red:{x:state.x,v:state.v,braking:state.braking},blue:{x:state.seen,v:state.v,braking:false},lagDistance:recipe.route.lagMs/1000*state.v,delayed:{frames:[{v:recipe.route.speed}]},challenge:{label:state.note,help:"Left power · Right brake"}});
  const stop=recipe.route.stops[Math.min(state.stop,recipe.route.stops.length-1)];
  el("stopName").textContent=stop.name.toUpperCase()+" · "+stop.at+" m";
  el("platform").setAttribute("transform","translate("+(origin+scale*stop.at)+" 0)");
  el("result").textContent=state.note;
  el("prompt").textContent=state.note;
  el("go").disabled=!playing||state.done||state.dwell>0;
  el("brake").disabled=!playing||state.done||state.dwell>0;
}
function begin(){
  state=startRun(recipe);playing=true;input={throttle:false,brake:false};last=performance.now();
  el("play").textContent="Restart run";
  paint();
}
function loop(now){
  if(playing&&!state.done){
    const dt=Math.min(.05,(now-last)/1000||0);
    state=drive(recipe,state,dt,input);
    if(state.done)playing=false;
    paint();
  }
  last=now;
  if(flat)requestAnimationFrame(loop);
}
el("play").onclick=begin;
el("reset").onclick=begin;
el("go").onpointerdown=()=>{input.throttle=true;};
el("go").onpointerup=el("go").onpointerleave=()=>{input.throttle=false;};
el("brake").onpointerdown=()=>{input.brake=true;};
el("brake").onpointerup=el("brake").onpointerleave=()=>{input.brake=false;};
window.addEventListener("keydown",e=>{
  if(e.code==="ArrowUp"||e.code==="KeyW"){input.throttle=true;e.preventDefault();}
  if(e.code==="ArrowDown"||e.code==="KeyS"||e.code==="Space"){input.brake=true;e.preventDefault();}
});
window.addEventListener("keyup",e=>{
  if(e.code==="ArrowUp"||e.code==="KeyW")input.throttle=false;
  if(e.code==="ArrowDown"||e.code==="KeyS"||e.code==="Space")input.brake=false;
});
function mode(isFlat){
  flat=isFlat;
  el("flat").setAttribute("aria-pressed",String(flat));
  el("space").setAttribute("aria-pressed",String(!flat));
  el("art").setAttribute("aria-hidden",String(!flat));
  el("art").style.display=flat?"":"none";
  el("world").hidden=flat;
  world?.show(!flat);
  paint();
  if(flat)requestAnimationFrame(loop);
}
async function space(){
  el("space").disabled=true;
  try{
    const {createWorld}=await import("./world.mjs");
    world??=createWorld(el("world"),now=>{
      if(playing&&!state.done){
        const dt=Math.min(.05,(now-last)/1000||0);
        state=drive(recipe,state,dt,input);
        if(state.done)playing=false;
        paint();
      }
      last=now;
    },()=>{input.brake=!input.brake;},()=>{input.throttle=!input.throttle;});
    mode(false);
  }finally{el("space").disabled=false}
}
el("space").onclick=()=>space().catch(report);
el("flat").onclick=()=>mode(true);
el("vr").onclick=async()=>{
  el("vr").disabled=true;
  try{
    const session=await navigator.xr.requestSession("immersive-vr");
    try{
      if(!world||flat)await space();
      await world.enter(session);
    }catch(e){await session.end();throw e}
  }catch(e){report(e)}
  finally{el("vr").disabled=false}
};
window.addEventListener("pagehide",event=>{
  if(!event.persisted){world?.dispose();view.dispose()}
});
paint();
requestAnimationFrame(loop);
if(navigator.xr && await navigator.xr.isSessionSupported("immersive-vr").catch(()=>false)){
  el("vr").disabled=false;
}else el("vr").textContent="VR unavailable";
