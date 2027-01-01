import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {initial,cycle,impact,powerAt,target,strike,score} from "./model.mjs";
const r=JSON.parse(readFileSync(new URL("recipe.json",import.meta.url)));

test("a perfect profile is achievable in either direction, even with cooling",()=>{
  for(const dir of [1,-1]){
    let s=initial(r);
    for(let i=0;i<5;i++){
      if(dir===-1)s=cycle(s,-1);
      const before=s;
      s=strike(r,s,target(r,s));
      assert.equal(before.zones[before.selected],null);
      assert.equal(score(s),20*(i+1));
    }
    assert.throws(()=>strike(r,s,.5),/already/);
  }
});
test("energy, deformation and cross section",()=>{
  const a=impact(r,0,1),b=impact(r,4,1);
  assert.ok(Math.abs(a.joules-r.massKg*r.gravity*r.radiusM)<1e-8);
  assert.ok(b.mm>a.mm&&Math.abs(a.mm*a.spread-16)<1e-8);
  assert.equal(impact(r,0,0).mm,16);
  assert.throws(()=>impact(r,0,NaN));
  assert.deepEqual([0,650,1300,1950,2600].map(t=>powerAt(r,t)),[0,.5,1,.5,0]);
});
test("a shop order pays by quality and cold steel yields less",async()=>{
  const {orderRecipe,forgeImpact,payFor,cool,reheat}=await import("./model.mjs");
  const job=orderRecipe(r,r.shift[0]);
  assert.equal(job.targetMm.length,5);
  assert.ok(forgeImpact(r,100,1).mm<forgeImpact(r,40,1).mm);
  assert.equal(payFor(r.shift[0],100),r.shift[0].pay);
  assert.ok(payFor(r.shift[0],40)<r.shift[0].pay);
  assert.ok(cool(r,80,1)<80);
  assert.ok(reheat(r,40,1)>40);
});
