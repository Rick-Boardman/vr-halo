// SPDX-License-Identifier: Apache-2.0
/** One camera transition at a time. The application approves the logical
 * destination first. Angles are quarter turns clockwise from north (-Z).
 * The returned pose never determines collisions or trigger timing. */
export function gridMotion({x=0,z=0,facing=0,duration=.16}={}) {
  if (![x,z,facing].every(Number.isInteger) || !Number.isFinite(duration) || duration<0)
    throw new RangeError("gridMotion: invalid origin or duration");
  let target={x,z,facing}, start=target, elapsed=duration;
  function sample(dt=0) {
    if (!Number.isFinite(dt)||dt<0) throw new RangeError("gridMotion: invalid time");
    elapsed=Math.min(duration,elapsed+dt);
    const t=duration ? elapsed/duration : 1, u=t*t*(3-2*t);
    const blend=k=>start[k]+(target[k]-start[k])*u;
    return {x:blend("x"),z:blend("z"),yaw:-blend("facing")*Math.PI/2};
  }
  return {
    sample,
    get busy(){return elapsed<duration;},
    get cell(){return {...target,facing:(target.facing%4+4)%4};},
    step(forward,turn,allow){
      if (![forward,turn].every(n=>Number.isInteger(n)&&Math.abs(n)<=1) ||
          Math.abs(forward)+Math.abs(turn)!==1)
        throw new RangeError("gridMotion: one step or turn required");
      if (elapsed<duration) return false;
      const from=this.cell, dir=from.facing;
      const next={x:from.x+[0,1,0,-1][dir]*forward,
        z:from.z+[-1,0,1,0][dir]*forward,facing:target.facing+turn};
      if (forward && !allow(from,{...next,facing:dir})) return false;
      start=target;
      target=next;
      elapsed=0;
      return true;
    }
  };
}
