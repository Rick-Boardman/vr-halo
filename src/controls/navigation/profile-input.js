// SPDX-License-Identifier: Apache-2.0
import {bindSurfaceDrag} from "./surface-navigation.js";
import {controllerAxes} from "./profiles.js";

// Map physical codes to the existing intent slots, including release events.
export function profileBindings(p, overrides = {}) {
  const defaults = {
    forward:"KeyW", back:"KeyS", left:"KeyA", right:"KeyD",
    fast:"ShiftLeft", fastRight:"ShiftRight", home:"Home", cancel:"Escape",
    ...(p.autoWalk && {auto:"KeyX"}),
    ...((p.volume || p.travel==="pan") && {up:"KeyT", down:"KeyG"}),
    ...(p.drag && {lookLeft:"KeyQ",lookRight:"KeyE",lookUp:"KeyR",lookDown:"KeyF"}),
    ...(p.roll && {rollLeft:"KeyZ",rollRight:"KeyC"})
  };
  const codes = new Map();
  for (const action of Object.keys(overrides)) {
    if (!Object.hasOwn(defaults, action)) throw new Error("halo: unknown action " + action);
  }
  const help = Object.entries(defaults).map(([action, slot]) => {
    const code = Object.hasOwn(overrides, action) ? overrides[action] : slot;
    if (typeof code !== "string" || !/^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space|Home|End|Enter|Escape|PageUp|PageDown)$/.test(code))
      throw new Error("halo: invalid code " + code);
    if (codes.has(code)) throw new Error("halo: conflicting binding " + code);
    codes.set(code, slot);
    return {action, code};
  });
  return {help, resolve: code => codes.get(code)};
}

// Discrete commands and analog intent for application-owned simulations.
// The caller owns collision, selection and vehicle physics.
export function bindProfileInput({element,profile:p,keys,enabled=()=>true,home,select,cancel,menu,action,
    host=window,gamepad=()=>navigator.getGamepads?.()?.find(g=>g?.mapping==="standard")}) {
  const held=new Set(), bindings=[];
  const {help,resolve}=profileBindings(p,keys);
  let auto=false, dx=0,dy=0,px=0,py=0,wheel=0,previous=[];
  const clear=()=>{held.clear();auto=false;dx=dy=px=py=wheel=0;};
  const on=(target,event,fn)=>{target.addEventListener(event,fn);bindings.push(()=>target.removeEventListener(event,fn));};
  const drag=bindSurfaceDrag({element,enabled,tap:select,
    rotate(x,y){if(p.drag){dx+=x;dy+=y;}},
    pan:p.pan ? (x,y)=>{px+=x;py+=y;} : undefined,
    zoom:p.zoom || p.dolly ? factor=>{auto=false;wheel+=Math.log(factor);} : undefined});
  on(host,"blur",clear);
  on(host,"focusin",clear);
  on(host,"keydown",e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||!enabled()||
      e.target?.closest?.("input,textarea,select,[contenteditable=true]"))return;
    if(p.driver && (e.code==="Equal"||e.code==="Minus")){
      held.add(e.code);e.preventDefault();return;
    }
    const k=resolve(e.code);
    if (!k) return;
    if(k==="Escape"){clear();cancel?.();return;}
    if(k==="Home"){e.preventDefault();clear();home?.();return;}
    if(k==="KeyX"&&p.autoWalk){if(!e.repeat)auto=!auto;e.preventDefault();return;}
    if(k==="KeyS")auto=false;
    if(!/^Key[WASD]$|^Shift/.test(k)&&!((p.volume||p.travel==="pan")&&/^Key[TG]$/.test(k))&&
        !(p.drag&&/^Key[QERF]$/.test(k))&&!(p.roll&&/^Key[ZC]$/.test(k)))return;
    held.add(k);e.preventDefault();
  });
  on(host,"keyup",e=>held.delete(resolve(e.code)??e.code));
  const axis=(a,b)=>Number(held.has("Key"+a))-Number(held.has("Key"+b));
  function read(dt) {
    if(!enabled()){clear();return null;}
    const pad=gamepad(),axes=pad?.axes||[],buttons=pad?.buttons||[];
    const pressed=i=>!!buttons[i]?.pressed;
    if(pressed(0)&&!previous[0]||pressed(7)&&!previous[7])select?.();
    if(pressed(1)&&!previous[1]){clear();cancel?.();}
    if(pressed(2)&&!previous[2])action?.();
    if(pressed(3)&&!previous[3])menu?.();
    previous=Array.from(buttons,b=>b.pressed);
    const stick=controllerAxes(p,{x:axes[0],y:axes[1]},{x:axes[2],y:axes[3]},
      {fast:pressed(10),bank:Number(pressed(5))-Number(pressed(4))});
    if(stick.y<0)auto=false;
    const x=axis("D","A")+stick.x, y=(auto?1:axis("W","S"))+stick.y, z=axis("T","G");
    const length=Math.max(1,Math.hypot(x,y,z));
    const result={x:x/length,y:y/length,z:z/length,
      yaw:(axis("Q","E")+stick.yaw)*dt*1.6-dx*.005,
      pitch:(axis("R","F")+stick.pitch)*dt*1.4-dy*.005,
      headYaw:-dx*.005,headPitch:-dy*.005,
      roll:(axis("C","Z")+stick.roll)*dt*1.6,
      fast:held.has("ShiftLeft")||held.has("ShiftRight")||stick.fast,
      auto,px,py,wheel:wheel+dt*(Number(held.has("Equal"))-Number(held.has("Minus"))),
      dragging:drag.active(),connected:!!pad};
    dx=dy=px=py=wheel=0;
    return result;
  }
  return {read,help,reset:clear,stopAuto(){auto=false;},dispose(){clear();drag();for(const remove of bindings)remove();}};
}
