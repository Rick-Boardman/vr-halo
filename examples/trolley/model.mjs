import {createRun} from "./node_modules/@rb/arcade-simulation/index.js";

export function controls(recipe) {
  const {motor,brake,camera} = recipe.components;
  return {speed:[...motor.speed,motor.default],brake:[...brake.deceleration,brake.default],lag:[...camera.lag,camera.default]};
}

export function configure(recipe, params) {
  if (params.has("v") && params.get("v") !== String(recipe.version)) throw Error("Unknown trolley version");
  const config = {};
  for (const [key,[min,max,step,initial]] of Object.entries(controls(recipe))) {
    const n = Number(params.get(key) ?? initial);
    if (!Number.isFinite(n) || n<min || n>max || !Number.isInteger((n-min)/step)) throw RangeError("Invalid "+key);
    config[key] = n;
  }
  return config;
}

// Delay is modelled as distance travelled before the current reading arrived.
// Until the single brake command the vehicle travels at a constant speed.
export function compare(recipe, input) {
  const {speed,brake,lag} = configure(recipe,new URLSearchParams(input));
  const distance = speed*speed/(2*brake), lagDistance = speed*lag/1000;
  const approach = createRun({
    scene:recipe.id,version:String(recipe.version),hz:recipe.hz,every:25,
    initial:{x:0,v:speed,braking:false},
    step({x,v,braking},predict,{dt,emit}) {
      const reading = x-lagDistance;
      if (!braking && reading+(predict ? lagDistance : 0)+distance >= recipe.platform-1e-8) {
        braking = true;
        emit("brake",{x});
      }
      const duration = braking ? Math.min(dt,v/brake) : dt;
      const next = braking ? Math.max(0,v-brake*duration) : v;
      const position = x+(v+next)*duration/2;
      if (v && next<1e-8) emit("stop",{x:position});
      return {x:position,v:next<1e-8 ? 0 : next,braking};
    }
  });
  const prefix = [approach.seek(0)];
  while (prefix.at(-1).x + distance < recipe.platform-1e-8) prefix.push(approach.advance(false));
  const fork = approach.tick;
  const finish = predict => {
    const run = approach.branch(fork), frames = prefix.slice();
    while(frames.at(-1).v>0) frames.push(run.advance(predict));
    return {frames,error:frames.at(-1).x-recipe.platform,brakeAt:frames[frames.findIndex(f=>f.braking)-1].x};
  };
  return {fork,distance,lagDistance,delayed:finish(false),predicted:finish(true)};
}

export function startRun(recipe){
  const route=recipe.route;
  return {x:0,v:0,seen:0,braking:false,throttle:false,stop:0,dwell:0,riders:0,fares:0,late:0,clock:0,done:false,note:"Take the controller. The cab camera shows the track "+(route.lagMs/1000).toFixed(1)+" seconds late."};
}

export function drive(recipe,state,dt,input){
  if(state.done)return state;
  const route=recipe.route, stop=route.stops[state.stop];
  const next={...state,clock:state.clock+dt};
  if(next.dwell>0){
    next.dwell=Math.max(0,next.dwell-dt);next.v=0;next.braking=false;next.throttle=false;
    if(next.dwell===0){
      next.riders=Math.max(0,next.riders-Math.min(next.riders,2))+stop.board;
      next.fares+=stop.board*route.fare;
      next.stop++;
      next.note=next.stop>=route.stops.length?"Ferry reached. Fares "+next.fares+".":"Doors closed. Next stop "+route.stops[next.stop].name+".";
      if(next.stop>=route.stops.length)next.done=true;
    }
    next.seen=Math.max(0,next.x-next.v*route.lagMs/1000);
    return next;
  }
  next.throttle=!!input.throttle;next.braking=!!input.brake;
  if(next.braking)next.v=Math.max(0,next.v-route.brake*dt);
  else if(next.throttle)next.v=Math.min(route.speed,next.v+3.2*dt);
  else next.v=Math.max(0,next.v-0.4*dt);
  next.x+=next.v*dt;
  next.seen=Math.max(0,next.x-route.lagMs/1000*Math.max(next.v,0.01));
  if(next.v===0&&Math.abs(next.x-stop.at)<=3){
    next.dwell=stop.wait;next.note="Stopped at "+stop.name+". Passengers boarding.";
    if(next.clock>stop.at/route.speed+18)next.late++;
  }else if(next.x>stop.at+3&&next.v===0){
    next.note="Past "+stop.name+". Back up is not on this line. The run is spoiled.";
    next.done=true;
  }else if(next.x>stop.at+8){
    next.note="You passed "+stop.name+".";
    next.done=true;
  }
  return next;
}
