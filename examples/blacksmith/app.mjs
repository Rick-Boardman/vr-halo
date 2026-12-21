// SPDX-License-Identifier: Apache-2.0
import { createNetCivExampleUsage } from "../netciv-usage.mjs";
const usage = createNetCivExampleUsage("blacksmith");
import {createDomView} from "../../src/dom.js";
import {initial,powerAt,target,impact,strike,cycle,score} from "./model.mjs";
const el=id=>document.getElementById(id);
const report=e=>{el("error").textContent=e.message;};
const recipe=await fetch("./recipe.json").then(r=>{
  if(!r.ok)throw Error("Forge recipe unavailable");
  return r.json();
}).catch(e=>{report(e);throw e});
const n=recipe.targetMm.length;
let state=initial(recipe),swing=null,world,flat=true,steady=matchMedia("(prefers-reduced-motion: reduce)").matches;
let audio,sound=false,epoch=performance.now(),message="";
const center=i=>240+i*120;
function shape(parent,name,attrs){
  const item=document.createElementNS("http://www.w3.org/2000/svg",name);
  for(const [key,value] of Object.entries(attrs))item.setAttribute(key,value);
  el(parent).append(item);
  return item;
}
for(const x of [65,108,839,880])for(let i=0;i<(x%3+3);i++)
  shape("chains","use",{href:"#chain",x,y:i*32-10});
const zones=recipe.targetMm.map((mm,i)=>{
  const x=center(i);
  const stock=shape("zones","rect",{x:x-59,width:118,rx:5,fill:"url(#iron)"});
  shape("zones","path",{d:"M"+(x-58)+" "+(270-5*mm)+"h116",stroke:"#271e1a","stroke-width":5,"stroke-dasharray":"10 5"});
  const text=shape("zones","text",{x,y:311,fill:"#f9eada","text-anchor":"middle","font-size":24,"font-weight":700});
  text.textContent=i+1;
  return {stock,text};
});
const sparks=Array.from({length:22},()=>shape("sparks","circle",{fill:"#ffdf80",r:3}));
const view=createDomView(document,[
  {selector:"#progress",read:s=>s.count+" / "+n+" blows"},
  {selector:"#zone",read:s=>s.count===n?"Complete":"Zone "+(s.selected+1)+" · "+recipe.targetMm[s.selected]+" mm"},
  {selector:"#heat",read:s=>"Heat "+Math.round(100*(1-s.count*recipe.coolingPerBlow))+"%"},
  {selector:"#score",read:s=>score(s)+" / 100"}
]);
function ring(energy){
  if(!sound)return;
  for(const [index,freq] of [541,1173,1859,3141].entries()){
    const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
    osc.frequency.value=freq;
    gain.gain.setValueAtTime((.015+.008*energy)/(index+1),t);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.65-index*.12);
    osc.connect(gain).connect(audio.destination);osc.start();osc.stop(t+.7);
  }
}
el("audio").onclick=async()=>{
  try{
    audio??=new AudioContext();
    await audio.resume();sound=!sound;
    el("audio").setAttribute("aria-pressed",String(sound));
    el("audio").textContent=sound?"Sound on":"Sound off";
    if(sound)ring(1);
  }catch(e){report(e);}
};
function update(){
  const done=state.count===n;
  view.render(state);
  const ideal=done?0:target(recipe,state);
  el("goal").textContent=done?"Spring forged · "+score(state)+" points":
    "Aim for "+Math.round(ideal*100)+"% strength";
  el("band").style.left=Math.max(0,ideal-.05)*100+"%";
  el("band").style.width=(Math.min(1,ideal+.05)-Math.max(0,ideal-.05))*100+"%";
  el("meter").style.visibility=done?"hidden":"";
  el("strike").textContent=done?"Again":"Strike";
  for(const id of ["next","prev","power","steady"])el(id).disabled=done||!!swing;
  el("manual").hidden=!steady;
  el("steady").setAttribute("aria-pressed",String(steady));
  el("pct").value=el("power").value+"%";
  el("result").textContent=message+(done?" "+recipe.experiment:"");
  for(const [i,{stock,text}] of zones.entries()){
    const h=5*(state.zones[i]?.mm??recipe.thicknessMm);
    stock.setAttribute("height",h);stock.setAttribute("y",270-h);
    stock.setAttribute("opacity",1-state.count*.043);
    text.setAttribute("fill",i===state.selected&&!done?"#ffe064":"#fff5de");
    text.textContent=state.zones[i]?state.zones[i].mm.toFixed(1):i===state.selected?"▸ "+(i+1):i+1;
  }
}
function restart(){
  swing=null;state=initial(recipe);epoch=performance.now();
  message="Strike once per zone. Match the dashed outline. Each blow cools the steel.";
  update();
}
function step(dir){
  if(!swing){state=cycle(state,dir);update();}
}
const strength=now=>steady?Number(el("power").value)/100:powerAt(recipe,now-epoch);
function hit(){
  if(swing)return;
  usage?.pulse();
  if(state.count===n){restart();return;}
  const now=performance.now(),p=strength(now);
  swing={start:now,p,index:state.selected,contact:false};
  update();
}
function paint(){
  const now=performance.now();
  let t=swing?(now-swing.start)/1000:0;
  if(swing&&!swing.contact&&t>=.24){
    state=strike(recipe,state,swing.p);
    swing.contact=true;
    const h=state.zones[swing.index];
    message="Zone "+(swing.index+1)+" · "+h.joules.toFixed(2)+" J · "+h.mm.toFixed(1)+" mm · "+
      (Math.abs(h.error)<.15?"On target":Math.abs(h.error).toFixed(1)+" mm too "+(h.error>0?"thick":"thin"));
    ring(h.joules);update();
  }
  if(swing&&t>=.54){swing=null;update();}
  const i=swing?.index??state.selected,done=state.count===n;
  const p=swing?.p??strength(now);
  const angle=impact(recipe,0,p).angle;
  const lift=swing?(t<.24?angle*(1-(t/.24)**2):.5*Math.sin(Math.PI*(t-.24)/.30)):
    done ? .25 : angle;
  const age=swing?.contact?t-.24:-1;
  const mm=state.zones[i]?.mm??16;
  el("needle").style.left=100*p+"%";
  if(flat){
    const x=center(i),y=270-mm*5;
    el("hammer").setAttribute("transform","translate("+x+" "+y+") scale("+(i>2?-.78:.78)+" .78) rotate("+lift*30+" 175 -78)");
    for(const [j,s] of sparks.entries()){
      const active=age>=0&&!steady&&j<3+19*p;
      s.setAttribute("opacity",active?1-age/.3:0);
      if(!active)continue;
      s.setAttribute("cx",x+Math.cos(j*2.4)*age*620);
      s.setAttribute("cy",y-(330+j%7*69)*age+1150*age*age);
    }
  }else world.render({state,i,lift,age,p,ideal:done?0:target(recipe,state),score:score(state),done,steady});
}
function loop(){if(flat)paint();requestAnimationFrame(loop);}
function mode(diagram){
  flat=diagram;usage?.setMode(flat?"flat":"spatial");
  el("art").hidden=!flat;el("art").style.display=flat?"block":"none";
  el("world").hidden=flat;
  el("flat").setAttribute("aria-pressed",String(flat));
  el("space").setAttribute("aria-pressed",String(!flat));
  world?.show(!flat);
}
async function spatial(){
  const {createForge}=await import("./world.mjs");
  world??=createForge(el("world"),paint,hit,()=>{
    if(!steady)return step(1);
    if(swing||state.count===n)return;
    el("power").value=(Math.floor(Number(el("power").value)/5)*5+5)%105;
    update();
  });
  mode(false);
}
el("flat").onclick=()=>mode(true);
el("space").onclick=()=>spatial().catch(report);
el("vr").onclick=async()=>{
  el("vr").disabled=true;
  try{
    const session=await navigator.xr.requestSession("immersive-vr");
    try{await spatial();await world.enter(session);usage?.setXrSession(session);}
    catch(e){await session.end();throw e;}
  }catch(e){report(e);}
  finally{el("vr").disabled=false;}
};
el("strike").onclick=hit;el("reset").onclick=restart;
el("next").onclick=()=>step(1);el("prev").onclick=()=>step(-1);
el("steady").onclick=()=>{steady=!steady;update();};
el("power").oninput=update;
window.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.("input,summary,a"))return;
  if(e.code==="Space"&&e.target.closest?.("button"))return;
  if(!["Space","ArrowLeft","ArrowRight"].includes(e.code))return;
  e.preventDefault();
  if(!e.repeat)e.code==="Space"?hit():step(e.code==="ArrowLeft"?-1:1);
});
window.addEventListener("pagehide",e=>{
  if(!e.persisted){usage?.end();world?.dispose();audio?.close();view.dispose();}
});
restart();el("strike").disabled=false;requestAnimationFrame(loop);
if(await navigator.xr?.isSessionSupported("immersive-vr").catch(()=>false))el("vr").disabled=false;
