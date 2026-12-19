import * as T from "../../node_modules/three/build/three.module.js";

// One unit is one metre of tabletop space. The two parallel tracks share a stop line.
export function createWorld(host,advance,toggle,changeLag){
  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.xr.enabled=true;
  renderer.xr.addEventListener("sessionstart",()=>{host.dataset.immersive="yes"});
  renderer.xr.addEventListener("sessionend",()=>{host.dataset.immersive="no"});
  renderer.xr.setReferenceSpaceType("local");
  host.append(renderer.domElement);
  const camera=new T.PerspectiveCamera(42,2,.01,30);
  const scene=new T.Scene();
  scene.background=new T.Color(0x9dcfd5);
  const table=new T.Group();
  scene.add(table,new T.HemisphereLight(0xffffff,0xa0bac1,2));
  const sun=new T.DirectionalLight(0xffedc9,2.3);
  sun.position.set(2,5,3);scene.add(sun);
  const cube=new T.BoxGeometry(),wheel=new T.CylinderGeometry(.015,.015,.082,16);
  const materials=new Map();
  function box(parent,x,y,z,w,h,d,color,shape=cube){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color}));
    const obj=new T.Mesh(shape,materials.get(color));
    obj.position.set(x,y,z);obj.scale.set(w,h,d);parent.add(obj);
    return obj;
  }
  const dark=0x142d3a, gold=0xffb941, line=x=>(x-35)*.021;
  box(table,0,-.047,0,2.04,.09,.88,0x47796a);
  box(table,0,.002,0,2.04,.01,.55,0x897662);
  box(table,line(60),.018,0,.022,.014,.64,gold);
  for(let i=0;i<20;i++){
    const x=-.95+i*.1,h=.09+.09*Math.sin(i*13)**2;
    box(table,x,h/2,-.36,.065,h,.07,i%2?0x215547:0x32705a);
  }
  function trolley(z,color){
    for(let i=0;i<33;i++)box(table,i*.062-.99,.011,z,.021,.01,.144,0x553d2b);
    for(const side of [-1,1])box(table,0,.019,z+side*.041,2.04,.009,.009,0xced7d9);
    const car=new T.Group();table.add(car);car.position.z=z;
    box(car,-.105,.078,0,.21,.064,.094,color);
    box(car,-.105,.128,0,.207,.053,.089,0x16303b);
    box(car,-.105,.104,0,.21,.008,.096,gold);
    for(let i=0;i<7;i++)box(car,-.205+i*.033,.13,0,.007,.054,.094,0xffe6b1);
    box(car,-.105,.161,0,.224,.016,.105,dark);
    box(car,-.105,.177,0,.114,.016,.08,color);
    box(car,0,.08,0,.009,.021,.023,0xffecb1);
    for(const x of [-.17,-.14,-.065,-.035])box(car,x,.038,0,1,1,1,dark,wheel).rotation.x=Math.PI/2;
    return car;
  }
  const red=trolley(.14,0xc23816),blue=trolley(-.14,0x0663ba);
  // Only the immersive/3D adapter needs a texture for in-world text.
  const bitmap=document.createElement("canvas");bitmap.width=1024;bitmap.height=192;
  const ctx=bitmap.getContext("2d"),texture=new T.CanvasTexture(bitmap);
  texture.colorSpace=T.SRGBColorSpace;
  const panel=new T.Mesh(new T.PlaneGeometry(1.47,.276),new T.MeshBasicMaterial({map:texture}));
  panel.position.set(0,.37,-.28);table.add(panel);
  let last="";
  function render(f){
    red.position.x=line(f.red.x);blue.position.x=line(f.blue.x);
    const text="Camera "+f.red.x.toFixed(1)+" m    /    Prediction "+f.blue.x.toFixed(1)+" m";
    const caption=f.challenge?.label||"No. 7    ·    "+Math.round(1000*f.lagDistance/f.delayed.frames[0].v)+" ms delay    ·    Stop at 60 m";
    if(last===text+caption)return;
    last=text+caption;
    ctx.fillStyle="#102e39";ctx.fillRect(0,0,1024,192);
    ctx.textAlign="center";ctx.fillStyle="#ffbe50";ctx.font="bold 38px sans-serif";ctx.fillText(caption,512,49,970);
    ctx.fillStyle="white";ctx.font="bold 41px sans-serif";ctx.fillText(text,512,111);
    ctx.font="29px sans-serif";ctx.fillText(f.challenge?.help||"Left trigger changes delay    /    Right runs, pauses or replays",512,163);
    texture.needsUpdate=true;
  }
  function resize(){
    if(!host.clientWidth||renderer.xr.isPresenting)return;
    camera.aspect=host.clientWidth/host.clientHeight;
    camera.position.set(.25,.89,Math.max(1.52,2.95/camera.aspect));
    camera.lookAt(0,.13,0);camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth,host.clientHeight);
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  function show(active){
    if(active)resize();
    renderer.setAnimationLoop(active ? time=>{advance(time);renderer.render(scene,camera)} : null);
  }
  async function enter(session){
    session.addEventListener("select",event=>event.inputSource.handedness==="left"?changeLag():toggle());
    session.addEventListener("end",()=>{
      table.position.set(0,0,0);requestAnimationFrame(resize);
    },{once:true});
    table.position.set(0,-.42,-1.68);
    await renderer.xr.setSession(session);
  }
  function dispose(){
    show(false);observer.disconnect();
    for(const item of [cube,wheel,...materials.values(),panel.geometry,panel.material,texture,renderer])item.dispose();
    renderer.domElement.remove();
  }
  return {render,show,enter,dispose};
}
