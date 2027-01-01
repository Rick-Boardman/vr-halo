// SPDX-License-Identifier: Apache-2.0
import * as T from "../../node_modules/three/build/three.module.js";
import {createSceneRig} from "../../src/rig.js";
import {
  navigationModes, navigationProfile, navigationHelp, documentOffset, documentLimit,
  approachSpeed, flightSpeed, bindProfileInput, vehicleProfile, createChaseReturn, createPedals, turnToward
} from "../../src/controls/index.js";
import {createNavigationInstruments} from "../../src/navigation/instruments.js";
import {createWorld} from "./world.js";
import {sideViewProfile,sideExercise} from "./side-view.js";
let side;

const exercises={
  side:["Side View","Lift the crate, walk right twice and drop it on the gold switch. Press W to step onto the crate, walk to the ladder and climb to the exit. Try digging red bricks with Q or E. Follow tracks your position."],
  action:["Mark the targets","Hold left to paint the discs. Drag right while painting to look around. Tap right to switch between gold and blue. WASD stays on the ground."],
  document:["Look across the page","Turn with Q/E or left drag. Aim at a card and zoom toward it with W or X. S backs away. Right drag pans. Home resets the view."],
  board:["Inspect the village","Orbit with left drag. Tilt the view. T/G now move along the camera’s up and down axis. Zoom with W/S or the wheel. X toggles continuous zoom."],
  ground:["Stay on the road","Look up and press W. You stay on the ground. Toggle X to keep walking and hold Shift to go faster."],
  upright:["Keep the horizon level","Look around the corners of the console, then back at its center. Look up and press W to climb."],
  spatial:["Fly around the network","Look straight up and continue past vertical. Roll with Z/C. Compare the labels with the grid."],
  flight:["Fly through the gates","Hold W to cruise at 8 m/s. Keep Shift down to accelerate to 32 m/s. Release Shift to ease back to cruise. Try X for continuous flight."],
  vehicle:["Drive and look around","W powers or tucks. S brakes. Release and press again to reverse on powered vehicles. A/D steer off rails. Follow keeps your angle. Chase returns after a glance. Wheel or +/- changes distance."],
  follow:["Follow the car","Orbit the moving car. Bring it closer with W. Pan off center and use Home to restore the chase view."],
  shell:["Scene, HUD and VR shell","The console stays in the world. The instruments follow your eyes. Park the panel 90° right. Left drag to look right and find it. Q/E turns the rig and shell together. Lean and compare the two panel facings."]
};
const el=id=>document.getElementById(id),canvas=document.querySelector("canvas");
const renderer=new T.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(2,devicePixelRatio));
const scene=new T.Scene(),sun=new T.DirectionalLight(0xffefce,2.5);
sun.position.set(6,12,5);scene.add(sun,new T.HemisphereLight(0xf1fbff,0x82a2ca,1.9));
const camera=new T.PerspectiveCamera(60,1,.04,220);
const hud=createNavigationInstruments({THREE:T,camera});
const mode=el("mode"),depth=el("distance"),target=new T.Vector3(),offset=new T.Vector3();
const clamp=T.MathUtils.clamp;
let id,p,world,input,rig,look,range,speed,steer,time,paused=false,prev=0,lastHud=0;
let driver,pedals,recover;
let blue=false;
for(const key of [...navigationModes,"shell"])mode.add(new Option(key==="shell"?"VR shell simulator":navigationProfile(key).title,key));
mode.add(new Option(sideViewProfile.title,"side"));
function reset(){
  if(side)return side.reset();
  input.reset();time=steer=speed=0;offset.set(0,0,0);target.set(0,0,0);
  pedals=createPedals();recover=createChaseReturn();
  world.subject.position.set(0,0,7);
  range=id==="board"?17:id==="follow"?7:8;
  rig.player.position.set(0,1.6,7);
  camera.position.set(0,0,0);el("lean").value="0";
  camera.rotation.set(0,0,0,"YXZ");
  look.setQuaternion(new T.Quaternion());
  if(p.drag==="orbit")look.setPitch(id==="board"?-.68:-.24);
  el("angle").value="20";el("face").checked=false;depth.value="4.2";showDepth();el("status").textContent="";
  lastHud=-Infinity;
}
el("angle").oninput=showDepth;
function showDepth(){el("bearing").value=el("angle").value+"°";el("meters").value=Number(depth.value).toFixed(2)+" m";}
depth.oninput=showDepth;
function select(event){
  const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();
  ray.setFromCamera(event ? new T.Vector2((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2) : new T.Vector2(),camera);
  const hit=ray.intersectObjects(world.picks)[0];
  if(id==="action"&&hit?.object.name.startsWith("Target "))hit.object.material.color.set(blue?0x238bea:0xffb316);
  el("status").textContent=hit?"Selected · "+hit.object.name:id==="action"?"Action held":"";
}
function open(){
  input?.dispose();world?.dispose();rig?.player.removeFromParent();
  side?.dispose();side=null;
  id=mode.value;
  el("hud").hidden=id==="side";
  if(id==="side"){
    input=world=rig=null;
    el("depth").hidden=el("driving").hidden=true;
    el("badge").textContent=sideViewProfile.title;
    [el("title").textContent,el("task").textContent]=exercises.side;
    el("keys").replaceChildren();
    for(const [key,action] of sideViewProfile.help){
      const dt=document.createElement("dt"),dd=document.createElement("dd");
      dt.textContent=key;dd.textContent=action;el("keys").append(dt,dd);
    }
    side=sideExercise(el("stage"),()=>!paused,el("status"));
    side.grid(el("grid").ariaPressed==="true");
    return;
  }
  p=navigationProfile(id==="shell"?"upright":id);
  el("driving").hidden=id!=="vehicle";
  driver=id==="vehicle" ? vehicleProfile(el("motion").value,el("mount").value) : null;
  if(driver)p={...p,driver,pan:driver.camera!=="cab",dolly:driver.camera!=="cab"};
  ({rig,look}=createSceneRig({THREE:T,scene,renderer,camera,pitchMode:p.pitchMode}));
  world=createWorld(scene,id,driver?.movement);
  world.grid.visible=el("grid").ariaPressed==="true";
  el("title").textContent=exercises[id][0];el("task").textContent=exercises[id][1];
  el("badge").textContent=id==="shell"?"Shell simulator":p.title;
  el("depth").hidden=id!=="shell";
  el("keys").replaceChildren();
  for(const [key,action] of navigationHelp(p)){
    if(driver && !driver.steer && key==="A/D")continue;
    const dt=document.createElement("dt"),dd=document.createElement("dd");
    dt.textContent=key;dd.textContent=driver?.movement==="gravity"&&key==="W/S"?"Tuck / brake":
      id==="shell"&&key==="Left drag"?"Head look":action;
    el("keys").append(dt,dd);
  }
  input=bindProfileInput({element:canvas,profile:p,enabled:()=>!paused,home:reset,select,
    aim:event=>{if(event.buttons&1)select(event);},
    secondary:()=>{blue=!blue;el("status").textContent=blue?"Blue paint":"Gold paint";},
    release:()=>el("status").textContent="Action released",
    action:reset,cancel:()=>el("status").textContent="",menu:()=>mode.focus()});
  reset();
}
mode.onchange=()=>{setPause(false);open();canvas.focus({preventScroll:true});};
el("motion").onchange=mode.onchange;
el("mount").onchange=()=>{
  const position=world.subject.position.clone(),motion=speed,heading=steer;
  mode.onchange();world.subject.position.copy(position);speed=motion;steer=heading;
};
function setPause(value){paused=value;input?.reset();el("pause").ariaPressed=String(value);el("pause").textContent=value?"Resume":"Pause";}
el("pause").onclick=()=>{setPause(!paused);if(side)canvas.focus({preventScroll:true});};
el("reset").onclick=()=>{setPause(false);reset();canvas.focus({preventScroll:true});};
el("grid").onclick=()=>{
  const visible=el("grid").ariaPressed!=="true";
  if(side){side.grid(visible);canvas.focus({preventScroll:true});}else world.grid.visible=visible;
  el("grid").ariaPressed=String(visible);
};
el("hud").onclick=()=>{hud.setVisible(!hud.root.visible);el("hud").ariaPressed=String(hud.root.visible);};
const requested=location.hash.slice(1);
mode.value=Object.hasOwn(exercises,requested)?requested:"upright";
open();
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);resize();

function update(dt,c){
  const pos=rig.player.position,before=pos.clone(),pace=c.fast?6:3;
  if(id==="document"){
    const d=new T.Vector3();
    offset.add(documentOffset(d,look.getYaw(),look.getPitch(),range));
    look.setYaw(clamp(look.getYaw()+c.yaw,-documentLimit,documentLimit));
    look.setPitch(clamp(look.getPitch()+c.pitch,-documentLimit,documentLimit));
    offset.sub(documentOffset(d,look.getYaw(),look.getPitch(),range));
  }else if(id==="shell"){
    camera.position.x=Number(el("lean").value);
    camera.rotation.y+=c.headYaw;camera.rotation.x=clamp(camera.rotation.x+c.headPitch,-1.55,1.55);
    look.rotateYaw(c.yaw-c.headYaw);look.rotatePitch(c.pitch-c.headPitch);
  }else{
    look.rotateYaw(c.yaw);look.rotatePitch(c.pitch);look.rotateRoll(c.roll);
  }
  look.applyLook();
  if(p.drag==="orbit")look.setPitch(clamp(look.getPitch(),-1.54,-.05));
  const q=look.getQuaternion();
  const pan=new T.Vector3(-c.px,c.py,0).multiplyScalar(1.15*range/canvas.clientHeight).applyQuaternion(q);
  if(p.zoom){
    range=clamp(range*Math.exp(-c.wheel-c.y*pace*dt*.4),2,42);
    if(range===2&&c.auto){input.stopAuto();c.auto=false;}
    if(id==="follow"){
      time+=dt;world.subject.position.z=12-Math.abs((time*3+12)%48-24);
      world.subject.rotation.y=(time+4)%16<8?Math.PI:0;
      target.copy(world.subject.position);target.y=1;
    }
    const shift=new T.Vector3(c.x,c.z,0).multiplyScalar(pace*dt*range*.2);
    if(id==="document"){
      pan.set(-c.px,c.py,0).multiplyScalar(1.15*range/canvas.clientHeight);
      target.y=1.6;
      documentOffset(pos,look.getYaw(),look.getPitch(),range);
    }else{
      shift.applyQuaternion(q);
      if(id==="board")pan.y=0;
      pos.set(0,0,range).applyQuaternion(q);
    }
    offset.add(shift).add(pan);
    pos.add(target).add(offset);
  }else if(id==="vehicle"){
    const {power,brake}=pedals(c.y,speed,driver.reverse);
    speed=approachSpeed(speed,brake?0:driver.reverse?power*9:4+power*6,brake?10:3,dt,c.fast);
    if(driver.steer)steer-=c.x*dt*1.4;
    const vehicle=world.subject.position;
    vehicle.x-=Math.sin(steer)*speed*dt;vehicle.z-=Math.cos(steer)*speed*dt;
    if(Math.abs(vehicle.z)>54)vehicle.z-=Math.sign(vehicle.z)*108;
    if(Math.abs(vehicle.x)>54)vehicle.x-=Math.sign(vehicle.x)*108;
    world.subject.rotation.y=steer;
    world.subject.visible=driver.camera!=="cab";
    const blend=driver.recenter?recover(dt,c.dragging||c.yaw||c.pitch||c.px||c.py,speed):0;
    look.setYaw(turnToward(look.getYaw(),0,blend));
    look.setPitch(look.getPitch()*(1-blend));look.applyLook();
    range=clamp(range*Math.exp(-c.wheel),3,24);
    offset.add(pan).multiplyScalar(1-blend);
    pos.copy(vehicle);pos.y=1.6;
    if(world.subject.visible){
      pos.add(new T.Vector3(0,0,range).applyQuaternion(look.getQuaternion())
        .add(offset).applyAxisAngle(new T.Vector3(0,1,0),steer));
      pos.y=Math.max(.4,pos.y);
    }
    rig.playerYaw.rotation.y+=steer;
  }else{
    const v=new T.Vector3(c.x,c.z,-c.y);
    speed=id==="flight" ? (v.length()?flightSpeed(speed,8,dt,c.fast):0) : pace;
    if(p.travel==="walk")v.applyAxisAngle(new T.Vector3(0,1,0),look.getYaw());
    else v.applyQuaternion(q);
    pos.addScaledVector(v,speed*dt).add(pan);
    if(p.dolly && c.wheel)pos.add(new T.Vector3(0,0,-c.wheel*8).applyQuaternion(q));
    if(world.panel){
      const angle=T.MathUtils.degToRad(Number(el("angle").value));
      world.panel.position.set(Math.sin(angle),0,-Math.cos(angle)).multiplyScalar(Number(depth.value)).applyQuaternion(q).add(pos);
      world.panel.up.set(0,1,0).applyQuaternion(q);
      world.panel.lookAt(el("face").checked?camera.getWorldPosition(target):pos);
    }
  }
  return dt?pos.distanceTo(before)/dt:0;
}
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.05,(now-prev)/1000);prev=now;
  if(side){side.read();return;}
  const c=input.read(dt);
  const velocity=c?update(dt,c):0;
  if(now-lastHud>50){
    const a=hud.update({profile:p,rig:rig.playerYaw,autoWalk:c?.auto,speed:velocity,range,scale:8/range,
      depth:id==="shell"?Number(depth.value):undefined});
    canvas.dataset.pose=JSON.stringify({position:rig.player.position.toArray(),pitch:a.pitch,roll:a.roll,heading:a.heading,range,speed,eye:camera.getWorldPosition(new T.Vector3()).toArray(),panel:world.panel?.position.toArray(),facing:world.panel?.quaternion.toArray(),auto:!!c?.auto});
    lastHud=now;
  }
  renderer.render(scene,camera);
});
