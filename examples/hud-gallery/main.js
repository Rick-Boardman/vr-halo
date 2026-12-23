// SPDX-License-Identifier: Apache-2.0
import * as THREE from "three";
import { createSceneHudBootstrap, renderHudFrame, startAnimationLoop } from "../../src/core.js";
import { createHudSurface } from "../../src/hud-surface.js";
import { grid, hudKit, night, pageOf } from "../../src/hud-kit.js";

const canvas=document.querySelector("canvas");
function sizeCanvas(){
  canvas.width=innerWidth;
  canvas.height=innerHeight;
}
sizeCanvas();
window.addEventListener("resize",sizeCanvas);
const {hudSystem,scene,renderer,camera,navigation} = createSceneHudBootstrap({
  THREE, canvas, qualityCalibration:false,
  configureRenderer(r){ r.setPixelRatio(1); r.setSize(innerWidth,innerHeight,false); },
  hudOptions:{uiPreset:"minimal",visibleWindowKeys:["xr"]},
  buildWorld({scene}) {
    scene.background = new THREE.Color(0x08141d);
    scene.add(new THREE.GridHelper(48,48,0x386671,0x173448));
    return [];
  }
});
const hud = hudSystem.hud;
const state = { tab:"Cargo", page:0, filter:"", sort:1, count:0, level:.6, selected:"Water", scale:1 };
const goods = ["Water","Copper","Oats","Timber","Amber","Wool","Coal","Glass","Salt","Rope","Tea","Iron"];
const stock = goods.map((name,i)=>({name,qty:12+(i*31)%80}));
const tech = [
  {id:"Survey",col:0,row:1,needs:[]},
  {id:"Forestry",col:1,row:0,needs:["Survey"]},
  {id:"Mining",col:1,row:2,needs:["Survey"]},
  {id:"Shipyard",col:2,row:1,needs:["Forestry","Mining"]}
];
const learned = new Set();
let status = "Select supplies to load", stamp = 0;
const windowKey = "station";
const w = hudSystem.createWindow(windowKey,{title:"CARGO & SYSTEMS",x:20,y:120,w:480,h:480,
  closeable:false,scrollable:false,resizable:true,minW:305,minH:368,panelBgColor:0x0b1721,titleBarColor:0x173647});
let layout = "";
function fit() {
  const id = [hud.layoutW,hud.layoutH,hud.xr.supported,renderer.xr.isPresenting].join();
  if (id === layout) return;
  layout=id;
  if (renderer.xr.isPresenting) return;
  w.w=Math.min(530,hud.layoutW-16);
  w.h=Math.min(520,hud.layoutH-(hud.xr.supported?164:24));
  w.x=Math.round((hud.layoutW-w.w)/2);
  w.y=Math.max(hud.xr.supported?150:8,Math.floor((hud.layoutH-w.h)/2));
}
function message(value) { status=value; stamp=performance.now(); }
function load(id) {
  const item=stock.find(g=>g.name===id);
  if (!item || !item.qty) return;
  item.qty--; state.selected=id; state.count++;
  message("Loaded "+id+"  ·  "+state.count+" aboard");
}
const panel=createHudSurface({THREE,hudSystem,renderer,key:windowKey,draw(frame){
  const {width:W,height:H,ctx:c,now} = frame;
  const ui=hudKit(frame,night,state.scale);
  const {panel,text,button,chart,progress,slider,tree}=ui;
  const {ink,accent,gold,quiet}=night;
  const box=(x,y,w,h)=>({x,y,w,h});
  const band=(y,h)=>box(10,y,W-20,h);
  const bg=c.createLinearGradient(0,0,W,H);
  bg.addColorStop(0,"#163546");bg.addColorStop(1,"#08141e");
  panel(box(0,0,W,H),bg,null);
  text("NORTH QUAY",box(14,6,W*.55,36),21,ink,"left",true);
  text("Ship  04",box(W*.62,6,W*.38-14,36),14,accent,"right",true);
  const tabs=["Cargo","Research","Power"];
  grid(band(48,42),3,3).forEach((b,i)=>button(b,tabs[i],tabs[i],()=>{
    state.tab=tabs[i];message(["Select supplies to load","Complete each prerequisite","Set power with the slider"][i]);
  },{primary:state.tab===tabs[i]}));
  if (state.tab==="Cargo"){
    const [search,sort]=grid(band(101,39),2,2);
    button(search,"filter",state.filter||"Filter cargo",()=>{state.filter="";state.page=0;message("Type a name or use the A–M filter");},{
      input:e=>{
        if(e.key==="Backspace")state.filter=state.filter.slice(0,-1);
        else if(e.key.length===1)state.filter+=e.key;
        else return false;
        state.page=0;return true;
      }
    });
    button(sort,"sort",state.sort===1?"Stock ↑":"Stock ↓",()=>{state.sort*=-1;});
    const result=pageOf(stock,{filter:g=>state.filter==="A–M"?g.name[0]<"N":
      g.name.toLowerCase().includes(state.filter.toLowerCase()),compare:(a,b)=>(a.qty-b.qty)*state.sort,
      page:state.page,size:Math.max(1,Math.floor((H-251)/49))});
    state.page=result.index;
    result.rows.forEach((item,i)=>{
      const b=band(149+i*49,43);
      const hit=button(box(b.x,b.y,b.w*.46,b.h),item.name,item.name,()=>load(item.name),
        {selected:item.name===state.selected,disabled:!item.qty});
      progress(box(W*.51,b.y+18,W*.26,8),item.qty,100,hit?gold:accent);
      text(item.qty,box(W*.80,b.y,W*.20-18,b.h),16,gold,"right",true);
    });
    const [prev,filter,next]=grid(band(H-96,40),3,3);
    button(prev,"prev","‹ Prev",()=>state.page--,{disabled:!result.index});
    button(filter,"range",state.filter?"Show all":"A–M",()=>{state.filter=state.filter?"":"A–M";state.page=0;});
    button(next,"next","Next ›",()=>state.page++,{disabled:result.index+1===result.pages});
  }else if(state.tab==="Research"){
    tree(band(112,H-192),tech.map(n=>({...n,done:learned.has(n.id),available:n.needs.every(k=>learned.has(k))})),id=>{
      const missing=tech.find(n=>n.id===id).needs.filter(k=>!learned.has(k));
      if(missing.length)message("Requires "+missing.join(" + "));
      else {learned.add(id);message(id+" complete  ·  "+learned.size+"/4");}
    });
  }else{
    text("Output    "+Math.round(state.level*100)+"%",band(102,31),17,ink,"left",true);
    chart(band(144,H-300),[3,8,6,9,11,10,15,17,14,18,20*state.level]);
    slider(band(H-150,40),"power",state.level,v=>state.level=v);
    button(band(H-100,42),"scale",state.scale===1?"Larger text":"Regular text",()=>state.scale=state.scale===1?1.18:1);
  }
  const elapsed=now-stamp;
  if (stamp && elapsed<450){
    progress(box(12,H-48,W-24,4),elapsed,450);
    frame.animate(16);
  }
  text(status,band(H-39,32),14,stamp?gold:quiet,"center");
}});
globalThis.station={hudSystem,renderer,scene,state,panel,learned};
startAnimationLoop({renderer,THREE,maxDelta:.05,onFrame({dt}){
  fit();panel.prepare();
  renderHudFrame({renderer,scene,camera,dt,hudSystem,navigation});
  panel.afterHud();
}});
