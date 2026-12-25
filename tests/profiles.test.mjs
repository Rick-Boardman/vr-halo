import test from 'node:test'
import assert from 'node:assert/strict'
import {profileGeometry,geometryPool} from '@rb/halo/profiles'

const shape=[[0,.3],[.35,.5,.6,.2,-.1],[1,.1]]
test('a bent profile has caps, welded seam normals and normalized coordinates',()=>{
 const g=profileGeometry(shape)
 const {position,normal,uv}=g.attributes
 assert.equal(g.index.count,32*6*3)
 assert.ok(position.array.every(v=>Math.abs(v)<=.5))
 assert.ok(normal.array.every(Number.isFinite))
 assert.ok(uv.array.every(v=>v>=0&&v<=1))
 for(let i=0;i<3;i++){
  const k=i*33*3
  assert.deepEqual(normal.array.slice(k,k+3),normal.array.slice(k+96,k+99))
 }
 assert.equal(normal.getY(99),-1)
 assert.equal(normal.getY(132),1)
 g.dispose()
})
test('profiles cannot leak or dispose borrowed primitives',()=>{
 const base={}
 const pool=geometryPool({base})
 assert.equal(pool.resolve('base'),base)
 assert.throws(()=>pool.resolve('constructor'))
 let released=0
 const mesh=pool.resolve(shape)
 mesh.addEventListener('dispose',()=>released++)
 pool.finish()
 assert.equal(pool.resolve(structuredClone(shape)),mesh)
 pool.finish()
 assert.equal(released,0)
 pool.finish()
 pool.dispose()
 assert.equal(released,1)
 for(const invalid of [[],[[0,1],[1,-1]],[[0,1],[1,NaN]],[[0,1],[1,1,1,.1]],[[0,1],[0,.5],[1,.3]]])
  assert.throws(()=>profileGeometry(invalid))
})
