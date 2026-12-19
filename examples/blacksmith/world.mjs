// SPDX-License-Identifier: Apache-2.0
import * as T from "../../node_modules/three/build/three.module.js";
import {createToolGrip} from "@rb/arcade/presentation";

export function createForge(host,paint,hit,next){
  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.xr.enabled=true;
  renderer.xr.setReferenceSpaceType("local");
  host.append(renderer.domElement);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,2,.01,30),bench=new T.Group();
  scene.background=new T.Color(0x15232d);
  scene.add(bench,new T.HemisphereLight(0xfff3df,0x485263,1.65));
  const sun=new T.DirectionalLight(0xffedcb,2.6);
  sun.position.set(2,5,4);scene.add(sun);
  const light=new T.PointLight(0xff7021,1.1,1.6);
  light.position.set(0,.22,.27);bench.add(light);
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,16,12),materials=new Map();
  function mesh(parent,color,x,y,z,w,h,d,shape=cube){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.6}));
    const item=new T.Mesh(shape,materials.get(color));
    item.position.set(x,y,z);item.scale.set(w,h,d);parent.add(item);
    return item;
  }
  mesh(bench,0x46332a,0,-.43,0,2.3,.18,1);
  mesh(bench,0x364451,0,-.26,0,.65,.22,.35);
  mesh(bench,0x53616a,0,-.33,0,1.13,.07,.46);
  mesh(bench,0x394650,0,-.085,0,1.48,.17,.39);
  mesh(bench,0x9e9789,0,-.012,0,1.5,.024,.41);
  const zone=i=>(i-2)*.24;
  const stocks=Array.from({length:5},(_,i)=>{
    const bar=mesh(bench,0xff941b,zone(i),.08,0,.236,.16,.1);
    bar.material.emissive.setHex(0xed4512);
    return bar;
  });
  const pointer=mesh(bench,0xffe697,0,.013,.17,.20,.012,.046);
  const swing=new T.Group();bench.add(swing);
  mesh(swing,0x905028,-.15,0,0,.67,.042,.044);
  mesh(swing,0x455568,-.42,0,0,.124,.226,.124);
  mesh(swing,0x92989a,-.42,-.109,0,.16,.055,.145);
  mesh(swing,0xabb0ab,-.42,.114,0,.116,.033,.13);
  const hand=new T.Group();swing.add(hand);
  mesh(hand,0x784832,.036,.022,-.035,.082,.061,.051,ball);
  for(let i=0;i<4;i++){
    mesh(hand,0x975c39,-.037+i*.029,.01,.017,.018,.049,.026,ball);
    mesh(hand,0x84472a,-.037+i*.029,-.023,.005,.017,.019,.028,ball);
  }
  mesh(hand,0xad7248,-.025,.039,.008,.055,.021,.024,ball).rotation.z=-.3;
  mesh(hand,0x425053,.123,.025,-.06,.112,.125,.128);
  const grip=createToolGrip({primary:hand,profiles:{hammer:{primary:{at:[0,0,0]}}}});
  grip("hammer");
  const sparks=Array.from({length:18},()=>mesh(bench,0xffd67c,0,0,0,.009,.009,.009,ball));
  const bitmap=document.createElement("canvas");bitmap.width=1024;bitmap.height=176;
  const ctx=bitmap.getContext("2d"),texture=new T.CanvasTexture(bitmap);
  texture.colorSpace=T.SRGBColorSpace;
  const panel=new T.Mesh(new T.PlaneGeometry(1.57,.27),new T.MeshBasicMaterial({map:texture}));
  panel.position.set(0,.98,-.14);bench.add(panel);
  let label="";
  function render({state,i,lift,age,p,ideal,score,done,steady}){
    for(const [j,stock] of stocks.entries()){
      stock.scale.y=.01*(state.zones[j]?.mm??16);
      stock.scale.z=.10*(state.zones[j]?.spread??1);
      stock.position.y=stock.scale.y/2;
    }
    stocks[0].material.emissiveIntensity=1-state.count*.12;
    pointer.position.x=zone(i);
    const side=i>2?-1:1;
    swing.scale.x=side;
    swing.position.set(zone(i)+side*.42,stocks[i].scale.y+.1365,0);
    swing.rotation.z=-side*lift;
    for(const [j,s] of sparks.entries()){
      s.visible=!steady&&age>=0&&j<3+15*p;
      if(s.visible)s.position.set(zone(i)+Math.cos(j*2.4)*age,stocks[i].scale.y+(1+j%5*.36)*age-4.905*age*age,Math.sin(j*2.4)*age);
    }
    const xr=renderer.xr.isPresenting;
    const text=done?"Spring forged   ·   "+score+"/100":
      "Zone "+(state.selected+1)+"   ·   Aim "+Math.round(ideal*100)+"%   ·   "+score+" pts";
    const key=text+Math.round(p*100)+xr+steady;
    if(key===label)return;
    label=key;ctx.fillStyle="#10181d";ctx.fillRect(0,0,1024,176);
    ctx.textAlign="center";ctx.fillStyle="#ffdf99";ctx.font="bold 42px sans-serif";ctx.fillText(text,512,50);
    if(!done){
      ctx.fillStyle="#465862";ctx.fillRect(56,74,912,28);
      ctx.fillStyle="#ffba51";ctx.fillRect(56+912*(ideal-.05),74,91,28);
      ctx.fillStyle="white";ctx.fillRect(50+912*p,62,12,52);
    }
    ctx.font="30px sans-serif";ctx.fillStyle="#fff5de";
    const hint=steady?"Left adds 5%   /   Right strikes":"Left changes zone   /   Right strikes";
    ctx.fillText(xr?(done?"Right trigger to restart":hint):"Match the marker to the gold band",512,150);
    texture.needsUpdate=true;
  }
  function resize(){
    if(!host.clientWidth||renderer.xr.isPresenting)return;
    camera.aspect=host.clientWidth/host.clientHeight;
    camera.position.set(.15,.7,Math.max(2.2,2.7/camera.aspect));
    camera.lookAt(0,.35,0);camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth,host.clientHeight);
  }
  const observer=new ResizeObserver(resize);observer.observe(host);
  function show(active){
    if(active)resize();
    renderer.setAnimationLoop(active?()=>{paint();renderer.render(scene,camera);}:null);
  }
  async function enter(session){
    const select=e=>e.inputSource.handedness==="left"?next():hit();
    session.addEventListener("select",select);
    session.addEventListener("end",()=>{
      session.removeEventListener("select",select);
      bench.position.set(0,0,0);host.dataset.immersive="no";requestAnimationFrame(resize);
    },{once:true});
    bench.position.set(0,-.42,-1.78);
    await renderer.xr.setSession(session);host.dataset.immersive="yes";
  }
  return {render,show,enter,dispose(){
    show(false);observer.disconnect();
    for(const item of [cube,ball,...materials.values(),texture,panel.material,panel.geometry,renderer])item.dispose();
    renderer.domElement.remove();
  }};
}
