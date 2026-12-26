// SPDX-License-Identifier: Apache-2.0
import * as T from "../../node_modules/three/build/three.module.js";

export function createWorld(scene,id,movement) {
  const world=new T.Group(), picks=[];
  scene.add(world);
  const grid=new T.GridHelper(120,120,0x6faaba,0x31516b);
  world.add(grid);
  const ground=["board","ground","action","follow","vehicle"].includes(id);
  scene.background=new T.Color(ground?0x9fd2da:0x08192c);
  scene.fog=new T.FogExp2(scene.background,.025);
  function mesh(shape,color,x,y,z,parent=world) {
    const obj=new T.Mesh(shape,new T.MeshStandardMaterial({color,roughness:.72}));
    obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  function box(x,y,z,w,h,d,color,parent){
    return mesh(new T.BoxGeometry(w,h,d),color,x,y,z,parent);
  }
  function label(message,x,y,z,w=2.6,billboard=false) {
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=160;
    const c=canvas.getContext("2d");
    c.fillStyle="#153b50";c.fillRect(0,0,512,160);c.fillStyle="#7cf2ce";c.fillRect(0,0,512,9);
    c.fillStyle="white";c.font="600 46px system-ui";c.textAlign="center";c.fillText(message,256,99,472);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const obj=billboard ? new T.Sprite(new T.SpriteMaterial({map})) :
      new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map}));
    obj.scale.set(w,w*160/512,1);obj.position.set(x,y,z);world.add(obj);
    obj.name=message;picks.push(obj);return obj;
  }
  function connect(a,b) {
    const path=new T.BufferGeometry().setFromPoints([a,b]);
    world.add(new T.Line(path,new T.LineBasicMaterial({color:0x7edbdb})));
  }
  const subject=new T.Group();world.add(subject);
  let panel;
  if(ground) {
    box(0,-.11,0,120,.2,120,0x467960);
    box(0,.005,0,4,.012,120,0x354659);
    for(let i=-20;i<21;i++)box(0,.02,i*3,.09,.01,1.6,0xffdf8b);
    for(let i=0;i<100;i++){
      const x=(i%2?1:-1)*(3.5+(i*17%23)),z=(i*31%79)-40;
      box(x,.55,z,.23,1.1,.23,0x714732);
      mesh(new T.ConeGeometry(.85,2.6,8),i%3?0x137366:0x48a779,x,2,z);
    }
    for(const x of [-5,5])for(const z of [-9,0,8]){
      box(x,1,z,3,2,3,0xf7d299);
      mesh(new T.ConeGeometry(2.45,1.6,4),0xa84432,x,2.8,z).rotation.y=Math.PI/4;
      box(x,1,z+1.51,.8,1.5,.05,0x235267);
    }
    label("NORTH",0,3,-11,3,true);
    if(id==="action"){
      for(const x of [-2,0,2]){
        const target=mesh(new T.CylinderGeometry(.6,.6,.14,40),0xfffaf0,x,1.6,-2);
        target.rotation.x=Math.PI/2;
        target.name="Target "+(2+x/2);picks.push(target);
        box(x,.55,-2,.11,1.1,.11,0x714732);
      }
    }
    if(id==="follow"||id==="vehicle"){
      if(movement==="track"){
        for(let i=-58;i<59;i++)box(0,.05,i,2.4,.07,.22,0x634838);
        for(const side of [-1,1])box(side*.76,.12,0,.09,.12,120,0xcad1d8);
        box(0,1.65,.75,1.8,1.35,1.7,0x9a392d,subject);
        box(0,2.4,.75,2,.12,1.95,0x263340,subject);
      }
      box(0,.55,0,1.7,.65,3.4,0xf09436,subject);
      box(0,1,.1,1.5,.68,1.65,0x265166,subject);
      for(const side of [-1,1])for(const z of [-1,1])box(side*.84,.34,z,.25,.65,.62,0x132131,subject);
    }
  } else if(id==="document") {
    const cards=["Intake","Review","Release"].map((s,i)=>label(s,(i-1)*3.25,1.6,0));
    connect(cards[0].position,cards[2].position);
    connect(cards[1].position,label("Revision",0,-.15,0).position);
  } else if(id==="spatial") {
    const center=new T.Vector3(0,1.6,0);
    for(let i=0;i<18;i++){
      const a=i*2.4,x=4*Math.cos(a),y=1.6+3*Math.sin(i*1.7),z=4*Math.sin(a);
      mesh(new T.IcosahedronGeometry(.35,1),i%2?0x65ecd7:0xf9af59,x,y,z);
      label("Node "+(i+1),x,y+.65,z,1.55,true);
      connect(center,new T.Vector3(x,y,z));
    }
    mesh(new T.IcosahedronGeometry(.6,2),0xfada77,0,1.6,0);
  } else if(id==="flight"){
    for(let i=0;i<100;i++) mesh(new T.TorusGeometry(2,.09,12,64),i%2?0x7dfada:0xffbf64,
      2*Math.sin(i*.8),1.6+Math.sin(i)*2,-7*i);
  } else {
    box(0,1.6,0,6,3,.18,0x154960);
    label("SCENE   /   FIXED",0,2.5,.11,3.5);
    for(let i=0;i<13;i++)box((i-6)*.38,1.1,.12,.24,.3+Math.abs(Math.cos(i*.77))*.92,.04,i%3?0x59d7ba:0xffbf64);
    if(id==="shell"){
      panel=label("VR SHELL",0,0,0,1.7);
      panel.material.depthTest=false;panel.material.transparent=true;panel.renderOrder=9000;
    }
  }
  return {grid,subject,panel,picks,dispose(){
    world.removeFromParent();
    world.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();});
  }};
}
