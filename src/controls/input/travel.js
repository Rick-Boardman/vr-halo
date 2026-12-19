// SPDX-License-Identifier: Apache-2.0
import { keyPredicate } from "./keyboard.js";

/** Read either DOM codes, lower-case dungeon keys or Halo's canonical keys. */
export function travelPace(keys, fast = 2) {
  const down = keyPredicate(keys);
  return ["Shift","shift","ShiftLeft","ShiftRight","shiftleft","shiftright"].some(down) ? fast : 1;
}

/** With zoom enabled W/S control distance, T/G take the vertical pan axis. */
export function createKeyboardTravel({ host=window, enabled=()=>true, arrows=false, fast=2, manualPress=false, rotation=false, zoom=false }={}) {
  const held=new Set();
  let auto=false;
  function stopZoom(){auto=false;}
  const directions={ KeyW:"up", KeyS:"down", KeyA:"left", KeyD:"right" };
  if(zoom)Object.assign(directions,{KeyW:"closer",KeyS:"farther",KeyT:"up",KeyG:"down"});
  if(rotation)Object.assign(directions,{KeyQ:"yawLeft",KeyE:"yawRight",KeyR:"pitchUp",KeyF:"pitchDown"});
  if(arrows) Object.assign(directions,{ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right"});
  function reset(){held.clear();stopZoom();}
  function press(e){
    if(e.ctrlKey || e.metaKey || e.altKey || !enabled() ||
        e.target?.closest?.("input,select,textarea,[contenteditable=true]"))return;
    if(zoom && e.code==="KeyX"){
      if(!e.repeat)auto=!auto;
      e.preventDefault();
      return;
    }
    if(e.code==="KeyS"||e.code==="Escape"||e.code==="Home")stopZoom();
    if(directions[e.code] || e.key==="Shift"){
      held.add(e.code);
      if(directions[e.code])e.preventDefault();
    }
  }
  function release(e){held.delete(e.code);}
  host.addEventListener("focusin",reset);
  if(!manualPress)host.addEventListener("keydown",press);
  host.addEventListener("keyup",release);
  host.addEventListener("blur",reset);
  function readZoom(){
    if(!enabled())reset();
    if(!zoom)return 0;
    return (Number(held.has("KeyW")||auto)-Number(held.has("KeyS")))*travelPace(held,fast);
  }
  function read(){
    if(!enabled())reset();
    const has=dir=>Number([...held].some(code=>directions[code]===dir));
    const x=has("right")-has("left"),y=has("up")-has("down");
    const scale=travelPace(held,fast)/Math.max(1,Math.hypot(x,y));
    return {x:x*scale,y:y*scale};
  }
  function pan(camera,target,distance,moveCamera=true,screenSpace=false){
    const {x,y}=read();
    if(!x && !y)return false;
    camera.updateWorldMatrix?.(true,false);
    const m=camera.matrixWorld.elements;
    if(screenSpace){
      for(const point of moveCamera?[target,camera.position]:[target]){
        point.x+=distance*(x*m[0]+y*m[4]);
        point.y+=distance*(x*m[1]+y*m[5]);
        point.z+=distance*(x*m[2]+y*m[6]);
      }
      return true;
    }
    const scale=distance/(Math.hypot(m[0],m[2])||1);
    const dx=scale*(m[0]*x+m[2]*y), dz=scale*(m[2]*x-m[0]*y);
    target.x+=dx;target.z+=dz;
    if(moveCamera){camera.position.x+=dx;camera.position.z+=dz;}
    return true;
  }
  function readRotation(){
    if(!enabled())reset();
    return {turn:Number(held.has("KeyQ"))-Number(held.has("KeyE")),
      tilt:Number(held.has("KeyR"))-Number(held.has("KeyF"))};
  }
  return {press,read,pan,readZoom,stopZoom,rotation:readRotation,reset,dispose(){
    host.removeEventListener("focusin",reset);
    host.removeEventListener("keydown",press);
    host.removeEventListener("keyup",release);
    host.removeEventListener("blur",reset);
    reset();
  }};
}
