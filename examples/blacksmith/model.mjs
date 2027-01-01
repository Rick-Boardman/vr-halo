// SPDX-License-Identifier: Apache-2.0
export function initial(recipe){
  return {zones:recipe.targetMm.map(()=>null),selected:0,count:0};
}

export function powerAt(recipe,time){
  const phase=time/recipe.cycleMs;
  return 1-Math.abs(2*(phase-Math.floor(phase))-1);
}

export function impact(recipe,count,power){
  if(!Number.isFinite(power)||power<0||power>1)throw RangeError("Swing outside 0–1");
  const angle=Math.acos(1-power);
  const drop=recipe.radiusM*(1-Math.cos(angle));
  const speed=Math.sqrt(2*recipe.gravity*drop);
  const joules=.5*recipe.massKg*speed*speed;
  const yieldRate=recipe.hotMmPerJoule*(1-count*recipe.coolingPerBlow);
  const mm=recipe.thicknessMm-joules*yieldRate;
  return {power,angle,speed,joules,mm,spread:recipe.thicknessMm/mm};
}

export function target(recipe,state){
  const full=recipe.thicknessMm-impact(recipe,state.count,1).mm;
  return (recipe.thicknessMm-recipe.targetMm[state.selected])/full;
}

export function cycle(state,direction=1){
  if(state.count===state.zones.length)return state;
  const n=state.zones.length;
  let i=state.selected;
  do{i=(i+direction+n)%n;}while(state.zones[i]);
  return {...state,selected:i};
}

export function strike(recipe,state,power){
  const i=state.selected;
  if(state.zones[i])throw Error("Zone already forged");
  const zones=state.zones.slice();
  const hit=impact(recipe,state.count,power);
  zones[i]={...hit,error:hit.mm-recipe.targetMm[i],order:state.count+1};
  return cycle({...state,zones,count:state.count+1});
}

export function score(state){
  return state.zones.reduce((sum,h)=>sum+(h?Math.max(0,Math.round(20-5*Math.abs(h.error))):0),0);
}

export function orderRecipe(recipe,order){
  return {...recipe,targetMm:order.targetMm};
}

export function cool(recipe,heat,dt){
  return Math.max(18,heat-recipe.heatLossPerSecond*dt);
}

export function reheat(recipe,heat,dt){
  return Math.min(100,heat+recipe.reheatPerSecond*dt);
}

export function yieldAt(recipe,heat){
  return recipe.hotMmPerJoule*(heat/100);
}

export function forgeImpact(recipe,heat,power){
  if(!Number.isFinite(power)||power<0||power>1)throw RangeError("Swing outside 0–1");
  const angle=Math.acos(1-power);
  const drop=recipe.radiusM*(1-Math.cos(angle));
  const speed=Math.sqrt(2*recipe.gravity*drop);
  const joules=.5*recipe.massKg*speed*speed;
  const mm=recipe.thicknessMm-joules*yieldAt(recipe,heat);
  return {power,angle,speed,joules,mm,spread:recipe.thicknessMm/mm,heat};
}

export function forgeTarget(recipe,heat,state){
  const full=recipe.thicknessMm-forgeImpact(recipe,heat,1).mm;
  return full<=0?1:(recipe.thicknessMm-recipe.targetMm[state.selected])/full;
}

export function forgeStrike(recipe,heat,state,power){
  const i=state.selected;
  if(state.zones[i])throw Error("Zone already forged");
  const zones=state.zones.slice();
  const hit=forgeImpact(recipe,heat,power);
  zones[i]={...hit,error:hit.mm-recipe.targetMm[i],order:state.count+1};
  return cycle({...state,zones,count:state.count+1});
}

export function payFor(order,points){
  const quality=Math.max(0,Math.min(1,points/100));
  return Math.round(order.pay*(0.35+0.65*quality));
}
