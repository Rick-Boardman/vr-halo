// SPDX-License-Identifier: Apache-2.0
import { keyPredicate } from "../input/keyboard.js";
export * from "./vehicle.js";
import { travelPace, createKeyboardTravel } from "../input/travel.js";
import { stickFromSources } from "../input/sticks.js";

/** Read an existing held-key set or record, including lower-case DOM codes. */
export function surfaceAxes(keys,{arrows="none",pitch=true,autoWalk=false}={}) {
  const down=keyPredicate(keys);
  const has=k=>down(k)||down(k.toLowerCase())||down("Key"+k)||down("key"+k.toLowerCase());
  const axis=(a,b,positive,negative,mode)=>Number(has(a)||(arrows===mode&&has(positive)))-
    Number(has(b)||(arrows===mode&&has(negative)));
  const x=axis("D","A","ArrowRight","ArrowLeft","move");
  const y=axis("W","S","ArrowUp","ArrowDown","move") || (autoWalk ? 1 : 0);
  const scale=travelPace(keys)/Math.max(1,Math.hypot(x,y));
  return {x:x*scale,y:y*scale,turn:axis("Q","E","ArrowLeft","ArrowRight","look"),
    tilt:pitch?axis("R","F","ArrowUp","ArrowDown","look"):
      Number(has("ArrowUp")&&arrows==="look")-Number(has("ArrowDown")&&arrows==="look")};
}

/** World delta for a Y-up ground plane. Yaw zero faces -Z. */
export function groundDelta(yaw,x,y,distance) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {x:distance*(x*c-y*s),z:-distance*(y*c+x*s)};
}

/** Grounded locomotion proposes a displacement. The game resolves terrain and collisions. */
export function createGroundNavigation({look,arrows="look",turnRate=1.6,tiltRate=1.2,
    sensitivity=.004,workKey=false,vrSpeed=.52}={}) {
  let snapped=false, autoWalk=false, xHeld=false;
  function rotate(yaw,pitch){
    look.rotateYaw(yaw);
    look.rotatePitch(pitch);
    look.applyLook();
  }
  return {
    reset(){snapped=autoWalk=xHeld=false;},
    get autoWalk(){return autoWalk;},
    drag(dx,dy){rotate(-dx*sensitivity,-dy*sensitivity);},
    step({dt,keys,speed,sources=null,facing,blocked=false}){
      if(blocked){autoWalk=false;return {x:0,z:0};}
      if(sources){
        autoWalk=false;
        const left=stickFromSources(sources,"left"),right=stickFromSources(sources,"right");
        if(Math.abs(right?.x)>.65&&!snapped){
          rotate(-Math.sign(right.x)*Math.PI/6,0);
          snapped=true;
        }
        if(!right||Math.abs(right.x)<.3)snapped=false;
        const x=Math.abs(left?.x)>.18?left.x:0,y=Math.abs(left?.y)>.18?-left.y:0;
        const dir=facing();
        return groundDelta(Math.atan2(-dir.x,-dir.z),x,y,dt*speed*vrSpeed/Math.max(1,Math.hypot(x,y)));
      }
      const down=keyPredicate(keys);
      const held=!!(down("X")||down("x")||down("KeyX"));
      if(held&&!xHeld)autoWalk=!autoWalk;
      xHeld=held;
      if(down("S")||down("s")||down("KeyS")||down("Escape")||down("escape")||
          (arrows==="move"&&(down("ArrowDown")||down("arrowdown"))))autoWalk=false;
      const {x,y,turn,tilt}=surfaceAxes(keys,{arrows,pitch:!workKey,autoWalk});
      rotate(turn*dt*turnRate,tilt*dt*tiltRate);
      return groundDelta(look.getYaw(),x,y,dt*speed);
    }
  };
}

/** Drag state for projected boards and grounded look. An unmoved primary press is a tap. */
export function bindSurfaceDrag({element,enabled=()=>true,pan,rotate,tap,zoom,threshold=5,touchPan=false,onStart}){
  let drag=null;
  const cancel=()=>{drag=null;};
  function down(e){
    if(drag||!enabled(e)||![0,2].includes(e.button))return;
    const panning=e.button===2||(touchPan&&e.pointerType==="touch");
    if(panning&&!pan)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,panning};
    onStart?.();
    element.setPointerCapture?.(e.pointerId);
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(!enabled(e)){cancel();return;}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<threshold)return;
    drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
    (drag.panning?pan:rotate)(dx,dy);
  }
  function up(e){
    if(drag?.id!==e.pointerId)return;
    const click=!drag.moved&&e.type==="pointerup"&&e.button===0&&enabled(e);
    cancel();
    if(click)tap?.(e);
  }
  const handlers={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up};
  if(pan)handlers.contextmenu=e=>e.preventDefault();
  if(zoom)handlers.wheel=e=>{if(enabled(e)){e.preventDefault();zoom(Math.exp(-e.deltaY*.001));}};
  for(const [name,fn] of Object.entries(handlers))element.addEventListener(name,fn,{passive:false});
  const dispose=()=>{cancel();for(const [name,fn] of Object.entries(handlers))element.removeEventListener(name,fn);};
  dispose.cancel=cancel;
  dispose.active=()=>!!drag;
  return dispose;
}

/** A vehicle holds forward throttle until the driver takes over. */
export function nextAutoDrive(active,event){
  if(event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey||
    event.target?.closest?.("input,textarea,select,[contenteditable=true]"))return active;
  if(["KeyS","ArrowDown","Escape","Home"].includes(event.code))return false;
  if(event.code!=="KeyX"||event.repeat)return active;
  event.preventDefault();
  return !active;
}

/** Accumulate view input between simulation frames for vehicle-mounted cameras. */
export function createFollowNavigation({element,keys,enabled,driver=false}){
  let dx=0,dy=0,panX=0,panY=0,zoom=0;
  const unbind=bindSurfaceDrag({element,enabled,touchPan:true,threshold:0,
    rotate(x,y){dx+=x;dy+=y;},pan(x,y){panX+=x;panY+=y;},
    zoom(factor){zoom-=Math.sign(factor-1)*1.6;}});
  function clear(){dx=dy=panX=panY=zoom=0;}
  function read(dt,cab){
    const {x,y,turn,tilt}=surfaceAxes(keys);
    const down=keyPredicate(keys);
    const keyZoom=Number(down("minus")||down("numpadsubtract"))-Number(down("equal")||down("numpadadd"));
    const result={yaw:turn*dt*1.6-(dx+(cab?panX:0))*.005,
      pitch:(dy+(cab?panY:0))*.005-tilt*dt*1.2,zoom:zoom+keyZoom*dt*12,
      active:unbind.active()||!!(turn||tilt||dx||dy||panX||panY),
      right:(driver?0:x*dt*.6)-panX/Math.max(1,element.clientHeight),
      forward:(driver?0:y*dt*.6)+panY/Math.max(1,element.clientHeight)};
    clear();
    return result;
  }
  return {read,dispose:unbind,reset(){clear();unbind.cancel();}};
}

/** Translate a follow target relative to the projected camera boom. */
export function panFollowTarget(offset,boom,distance,{forward,right}){
  const scale=distance/(Math.hypot(boom.x,boom.z)||1);
  offset.x+=(right*boom.z-forward*boom.x)*scale;
  offset.z-= (right*boom.x+forward*boom.z)*scale;
}

/** A canvas map's pan offsets live in screen pixels, regardless of map heading. */
export function createProjectedBoard({element,enabled,tap,changed,size,initialAngle=Math.PI/4,initialTilt=.52,speed=330}){
  const keys=createKeyboardTravel({enabled,rotation:true,zoom:true});
  const state={};
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function reset(){keys.reset();Object.assign(state,{angle:initialAngle,tilt:initialTilt,panX:0,panY:0,zoom:1});changed();}
  function pan(x,y){state.panX+=x;state.panY+=y;changed();}
  function turn(x,y=0){state.angle+=x;state.tilt=clamp(state.tilt+y,.32,.86);changed();}
  function zoom(factor,fromKeys=false){
    const next=clamp(state.zoom*factor,.55,3);
    if(!fromKeys||next===.55||next===3)keys.stopZoom();
    if(state.zoom!==next){state.zoom=next;changed();}
  }
  reset();
  const unbind=bindSurfaceDrag({element,tap,zoom,rotate:(x,y)=>turn(x*.009,y*.003),
    pan(x,y){const {width,height}=size();pan(x*width/element.clientWidth,y*height/element.clientHeight);}});
  function update(dt){
    const amount=keys.readZoom();
    if(amount)zoom(Math.exp(amount*Math.min(dt,.06)),true);
    const {x,y}=keys.read(),{turn:yaw,tilt}=keys.rotation();
    if(x||y)pan(-x*dt*speed,y*dt*speed);
    if(yaw||tilt)turn(-yaw*dt*1.6,tilt*dt*.55);
  }
  return {state,reset,pan,turn,zoom,update,dispose(){unbind();keys.dispose();}};
}
