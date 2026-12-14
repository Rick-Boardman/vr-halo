// SPDX-License-Identifier: Apache-2.0
import {createCameraCanvasHud, getCameraPlaneSize} from "../ui/camera-canvas-hud.js";

const degrees = a => Math.round(a*180/Math.PI);
const heading = a => (360-degrees(a)%360)%360;
export function readAttitude(THREE, object) {
  const q=object.getWorldQuaternion(new THREE.Quaternion());
  const {x,y,z}=new THREE.Euler().setFromQuaternion(q,"YXZ");
  return {yaw:y,pitch:x,roll:z,heading:Math.abs(Math.cos(x))<.001 ? null : heading(y)};
}

// A transparent, camera-local instrument strip. Pass actual world-space poses,
// including controller objects only when tracked. Never changes the rig.
export function createNavigationInstruments({THREE,camera}) {
  const hud=createCameraCanvasHud({THREE,camera,canvasWidth:960,canvasHeight:228,planeWidth:1,planeHeight:228/960});
  hud.mesh.renderOrder=10000;
  hud.mesh.material.depthWrite=false;
  hud.mesh.material.toneMapped=false;
  hud.texture.colorSpace=THREE.SRGBColorSpace;
  const c=hud.context;
  function line(x,y,u,v,color,width=3) {
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  function text(s,x,y,color="#eef8ff",size=24) {
    c.fillStyle=color;c.font="600 "+size+"px monospace";c.fillText(s,x,y);
  }
  function update({profile,rig,view=camera,controllers=[],autoWalk=false,speed=0,range=0,scale=1,depth}) {
    const plane=getCameraPlaneSize(camera,1);
    const width=Math.min(plane.width*.94,plane.height*.79);
    hud.root.scale.setScalar(width);
    hud.setPosition(0,-plane.height*.47+width*114/960,-1);
    const a=readAttitude(THREE,view), b=readAttitude(THREE,rig);
    const mint="#7cf2ce", amber="#ffca76", soft="#a5bfd3";
    c.clearRect(0,0,960,228);
    c.fillStyle="rgba(7,22,35,.95)";c.beginPath();c.roundRect(0,0,960,228,30);c.fill();
    c.save();c.translate(112,114);c.beginPath();c.arc(0,0,87,0,Math.PI*2);c.clip();
    c.rotate(a.roll);c.translate(0,a.pitch*63);
    c.fillStyle="#2075a1";c.fillRect(-210,-210,420,210);
    c.fillStyle="#986142";c.fillRect(-210,0,420,210);
    line(-110,0,110,0,"white");
    for(let i=-4;i<=4;i++)if(i)line(-18,i*20,18,i*20,"#ffffff99",2);
    c.restore();
    line(52,114,100,114,amber,6);line(124,114,172,114,amber,6);
    line(112,107,112,121,amber,6);
    const compass=a.heading==null?"VERTICAL":(["N","NE","E","SE","S","SW","W","NW"][Math.round(a.heading/45)%8]+"  "+a.heading+"°");
    const main=depth!=null ? "DEPTH "+depth.toFixed(2)+" m" :
      ({scale:"ZOOM "+Math.round(scale*100)+"%",range:"RANGE "+range.toFixed(1)+" m",
        axes:"YAW "+(a.heading??"—")+"°",compass})[profile.indicator];
    text(main,228,62,mint,34);
    text("Pitch "+degrees(a.pitch)+"°   Roll "+degrees(a.roll)+"°",228,116);
    const motion=profile.travel==="pan" && autoWalk ? "AUTO ZOOM • X stops" :
      (autoWalk?"AUTO • ":"")+speed.toFixed(1)+" m/s";
    text(motion,228,173,autoWalk?amber:soft,26);
    line(565,30,565,198,"#294153");
    const center=rig.getWorldPosition(new THREE.Vector3());
    function arrow(yaw,length,color) {
      const x=686-Math.sin(yaw)*length,y=118-Math.cos(yaw)*length;
      line(686,118,x,y,color,6);
      c.fillStyle=color;c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fill();
    }
    c.strokeStyle="#476176";c.lineWidth=2;c.beginPath();c.arc(686,118,81,0,Math.PI*2);c.stroke();
    arrow(b.yaw,74,amber);arrow(a.yaw,52,mint);
    for(const hand of controllers) {
      const v=hand.getWorldPosition(new THREE.Vector3()).sub(center);
      text(hand.name==="left"?"L":"R",678+v.x*75,125+v.z*75,"white",19);
    }
    text("Rig",794,67,amber);text("Camera",794,116,mint);
    text(controllers.length+" hands",794,165,soft,21);
    hud.markDirty();
    return a;
  }
  function dispose(){
    hud.root.removeFromParent();hud.mesh.geometry.dispose();hud.mesh.material.dispose();hud.texture.dispose();
  }
  return {root:hud.root,update,dispose,setVisible:hud.setVisible};
}
