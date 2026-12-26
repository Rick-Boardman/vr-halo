// SPDX-License-Identifier: Apache-2.0
// Travel belongs to the driver. The camera never changes pedal or steering intent.
export function vehicleProfile(movement, camera) {
  if (!["track","drive","gravity"].includes(movement) ||
      !["cab","chase","follow","orbit","free"].includes(camera))
    throw new RangeError("Unknown vehicle movement or camera");
  return Object.freeze({movement,camera,steer:movement!=="track",
    reverse:movement!=="gravity",attached:camera!=="free",recenter:camera==="chase"});
}

// A held opposite pedal remains a brake through zero. Release to arm reverse.
export function createPedals() {
  let braking=0;
  return (pedal,speed,reverse=true)=>{
    const sign=Math.sign(pedal);
    if(sign!==braking)braking=0;
    if(sign*speed<-.001 || (!reverse && sign<0))braking=sign;
    return {power:braking?0:pedal,brake:!!braking};
  };
}

// Apply only subject motion. Keep the camera boom AND the user's panned
// target. Supply heading in radians for a vehicle-relative sightseeing angle.
export function createSubjectFollow(){
  let previous=null;
  function track(position,target,subject,heading=0){
    if(previous){
      const angle=heading-previous.heading,c=Math.cos(angle),s=Math.sin(angle);
      for(const point of [position,target]){
        const x=point.x-previous.x,z=point.z-previous.z;
        point.x=subject.x+x*c+z*s;
        point.z=subject.z+z*c-x*s;
        point.y+=subject.y-previous.y;
      }
    }
    previous={x:subject.x,y:subject.y,z:subject.z,heading};
  }
  return {track,reset(){previous=null;}};
}

// Fraction of the remaining offset to remove this frame. Smoothstep
// starts and finishes at rest, with a shorter recovery at racing speed.
export function createChaseReturn(){
  let idle=0,t=0;
  const smooth=x=>x*x*(3-2*x);
  return (dt,active,speed=0)=>{
    if(active){idle=t=0;return 0;}
    idle+=dt;
    if(idle<=.75)return 0;
    if(t>=1)return 1;
    const from=smooth(t);
    t=Math.min(1,t+Math.min(dt,idle-.75)/(1.5-.5*Math.min(1,Math.abs(speed)/20)));
    return from>=1?1:(smooth(t)-from)/(1-from);
  };
}

export function turnToward(angle,target,fraction){
  const d=target-angle;
  return angle+Math.atan2(Math.sin(d),Math.cos(d))*fraction;
}
