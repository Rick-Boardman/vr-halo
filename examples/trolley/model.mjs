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
