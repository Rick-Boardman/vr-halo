// SPDX-License-Identifier: Apache-2.0
import {bindSurfaceDrag} from "./surface-navigation.js";
import {controllerAxes} from "./profiles.js";

// Map physical codes to the existing intent slots, including release events.
export function profileBindings(p, overrides = {}) {
  const defaults = {
    forward:"KeyW", back:"KeyS", left:"KeyA", right:"KeyD",
    fast:"ShiftLeft", fastRight:"ShiftRight", home:"Home", cancel:"Escape",
    ...(p.autoWalk && {auto:"KeyX"}),
    ...(p.jump && {jump:"Space"}),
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

// Mouse adapter for games that already own keyboard, touch and XR input.
// Additional button transitions during capture arrive as pointermove events.
export function createActionPointer({profile,primary,release,aim,rotate,secondary,
    threshold=7,tapMs=450}) {
  if(profile?.id!=="action")throw new RangeError("Expected first-person action profile");
  let turn=null,fire=null;
  function startTurn(e){
    turn={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,dragged:false};
  }
  function endTurn(e){
    if(turn?.id!==e.pointerId)return;
    const {x,y,time,dragged}=turn;
    turn=null;
    if(!dragged&&Math.hypot(e.clientX-x,e.clientY-y)<threshold&&e.timeStamp-time<tapMs)secondary?.(e);
  }
  function endFire(e){
    if(fire===null||(e&&fire!==e.pointerId))return;
    const id=fire;fire=null;release?.(id);
  }
  function down(e){
    if(e.button===1){e.preventDefault();secondary?.(e);return;}
    if(e.button!==0&&e.button!==2)return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if(e.button===2)startTurn(e);
    else {fire=e.pointerId;primary?.(e);aim?.(e);}
  }
  function move(e){
    if(e.button===2){
      if(e.buttons&2)startTurn(e);else endTurn(e);
      return;
    }
    if(e.button===0){
      if(!(e.buttons&1))endFire(e);
      else if(fire===null){fire=e.pointerId;primary?.(e);}
    }
    if(turn?.id===e.pointerId){
      const dx=e.clientX-turn.x,dy=e.clientY-turn.y;
      if(!turn.dragged&&Math.hypot(dx,dy)<threshold)return;
      turn.dragged=true;turn.x=e.clientX;turn.y=e.clientY;
      rotate?.(dx,dy,e);
    }
    aim?.(e);
  }
  function up(e){
    if(e.button===2)endTurn(e);
    if(e.button===0)endFire(e);
  }
  function cancel(e){
    if(!e||turn?.id===e.pointerId)turn=null;
    endFire(e);
  }
  return {down,move,up,cancel,active:()=>turn!==null,firing:()=>fire!==null};
}

// Discrete commands and analog intent for application-owned simulations.
// The caller owns collision, selection and vehicle physics.
export function bindProfileInput({element,profile:p,keys,enabled=()=>true,home,select,cancel,menu,action,secondary,aim,release,jump,
    host=window,gamepad=()=>navigator.getGamepads?.()?.find(g=>g?.mapping==="standard")}) {
  const held=new Set(), bindings=[];
  const {help,resolve}=profileBindings(p,keys);
  let auto=false, dx=0,dy=0,px=0,py=0,wheel=0,previous=[];
  const clear=()=>{held.clear();auto=false;dx=dy=px=py=wheel=0;mouse?.cancel();};
  const on=(target,event,fn)=>{target.addEventListener(event,fn);bindings.push(()=>target.removeEventListener(event,fn));};
  const mouse=p.id==="action"?createActionPointer({profile:p,primary:select,release,aim,secondary,
    rotate(x,y){dx+=x;dy+=y;}}):null;
  if(mouse){
    for(const [event,handle] of Object.entries({pointerdown:mouse.down,pointermove:mouse.move,
      pointerup:mouse.up,pointercancel:mouse.cancel,lostpointercapture:mouse.cancel})){
      on(element,event,e=>{
        if(e.pointerType!=="mouse")return;
        if(enabled(e))handle(e);else mouse.cancel();
      });
    }
    on(element,"contextmenu",e=>e.preventDefault());
  }
  const drag=bindSurfaceDrag({element,enabled:e=>(!mouse||e.pointerType!=="mouse")&&enabled(e),tap:select,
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
    if(k==="Space" && p.jump){
      if(e.target?.closest?.("button,a[href],[role=button]"))return;
      e.preventDefault();
      if(!e.repeat)jump?.();
      return;
    }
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
    const south=pressed(0)&&!previous[0];
    if(p.jump&&south)jump?.();
    if((!p.jump&&south)||(pressed(7)&&!previous[7]))select?.();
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
      dragging:drag.active()||!!mouse?.active(),firing:!!mouse?.firing(),connected:!!pad};
    dx=dy=px=py=wheel=0;
    return result;
  }
  return {read,help,reset:clear,stopAuto(){auto=false;},dispose(){clear();drag();for(const remove of bindings)remove();}};
}
