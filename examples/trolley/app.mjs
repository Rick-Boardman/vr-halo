import {createDomView} from "../../src/dom.js";
import {compare,configure,controls} from "./model.mjs";

const el=id=>document.getElementById(id);
const report=e=>{el("notice").textContent=e.message;};
const recipe=await fetch("./recipe.json").then(r=>{if(!r.ok)throw Error("Missing recipe");return r.json()}).catch(e=>{report(e);throw e});
const fields=controls(recipe);
let config;
try {config=configure(recipe,new URLSearchParams(location.search))}
catch(e){report(e);throw e}
const origin=214, scale=9.4;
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
for(let m=0;m<=80;m+=10)draw("scale","text",{x:origin+scale*m,y:345,"text-anchor":"middle"},m+" m");

const place=x=>"translate("+(origin+x*scale)+" 298)";
const display=(r)=>Math.abs(r.error)<recipe.tolerance ? "On target" : r.error.toFixed(1)+" m long";
const view=createDomView(document,[
  {selector:"#observed",attribute:"transform",read:f=>place(f.red.x)},
  {selector:"#prediction",attribute:"transform",read:f=>place(f.blue.x)},
  {selector:"#mark",attribute:"transform",read:f=>"translate("+(origin+scale*f.blue.x)+" 0)"},
  {selector:"#time",attribute:"value",read:f=>f.tick},
  {selector:"#clock",read:f=>(f.tick/recipe.hz).toFixed(2)+" s"},
  ...["red","blue"].flatMap(k=>[
    {selector:"#"+k,read:f=>f[k].v===0?display(f[k==="red"?"delayed":"predicted"]):f[k].v.toFixed(1)+" m/s"},
    {selector:"#"+k+"Info",read:f=>f[k].x.toFixed(1)+" m · "+(!f[k].v?"stopped":f[k].braking?"braking":"coasting")}
  ])
]);
let runs,tick=0,end,playing=false,epoch,world,flat=true;
function paint(){
  const sample=r=>r.frames[Math.min(tick,r.frames.length-1)];
  const frame={...runs,tick,red:sample(runs.delayed),blue:sample(runs.predicted)};
  view.render(frame);
  world?.render(frame);
  el("run").textContent=playing?"Pause":tick===end?"Replay":tick?"Resume":"Run trial";
  el("result").textContent=tick===end?"Camera: "+display(runs.delayed)+". Prediction: "+display(runs.predicted)+".":"";
}
el("save").onclick=()=>{
  const data={recipe,config,forkTick:runs.fork,drivers:{}};
  for(const driver of recipe.components.driver.modes){
    const {brakeAt,error,frames}=runs[driver];
    data.drivers[driver]={brakeAt,error,frames};
  }
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
  a.download="river-line-7.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
function rebuild(){
  el("notice").textContent="";
  playing=false;
  for(const [id,[min,max,step]] of Object.entries(fields)){
    Object.assign(el(id),{min,max,step,value:config[id]});
  }
  el("s").value=config.speed+" m/s";
  el("b").value=config.brake.toFixed(1)+" m/s²";
  el("l").value=config.lag+" ms";
  runs=compare(recipe,config);
  end=runs.delayed.frames.length-1;
  el("time").max=end;
  tick=0;
  el("lesson").textContent="At "+config.speed+" m/s the trolley travels "+runs.lagDistance.toFixed(1)+" m during the camera delay. The blue driver adds that distance to the reading. Both need "+runs.distance.toFixed(1)+" m to brake. Aim within 0.5 m.";
  paint();
}
function toggle(){
  if (tick===end)tick=0;
  playing=!playing;
  epoch=performance.now()-tick*1000/recipe.hz;
  paint();
}
function advance(now){
  if(!playing)return;
  const next=Math.min(end,Math.max(tick,Math.floor((now-epoch)*recipe.hz/1000)));
  if(next===tick)return;
  tick=next;
  if(tick===end)playing=false;
  paint();
}
function loop(now){
  if(flat)advance(now);
  requestAnimationFrame(loop);
}
for(const id of Object.keys(fields))el(id).oninput=()=>{config[id]=Number(el(id).value);rebuild()};
el("run").onclick=toggle;
el("reset").onclick=()=>{config=configure(recipe,new URLSearchParams());rebuild()};
el("time").oninput=e=>{playing=false;tick=Number(e.target.value);paint()};
el("share").onclick=async()=>{
  const url=new URL(location.href);
  url.search=new URLSearchParams({v:recipe.version,...config});
  history.replaceState(null,"",url);
  try{await navigator.clipboard.writeText(url.href);el("notice").textContent="Trial link copied."}
  catch{el("notice").textContent="Copy the trial link from the address bar."}
};
function mode(isFlat){
  flat=isFlat;
  el("flat").setAttribute("aria-pressed",String(flat));
  el("space").setAttribute("aria-pressed",String(!flat));
  el("art").setAttribute("aria-hidden",String(!flat));
  el("art").style.display=flat?"":"none";
  el("world").hidden=flat;
  world?.show(!flat);
  paint();
}
async function space(){
  el("space").disabled=true;
  try{
    const {createWorld}=await import("./world.mjs");
    world??=createWorld(el("world"),advance,toggle,()=>{
      config.lag=(config.lag+200)%1200;
      if(config.lag>1000)config.lag=0;
      rebuild();
    });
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
rebuild();
el("run").disabled=false;
requestAnimationFrame(loop);
if(navigator.xr && await navigator.xr.isSessionSupported("immersive-vr").catch(()=>false)){
  el("vr").disabled=false;
}else el("vr").textContent="VR unavailable";
