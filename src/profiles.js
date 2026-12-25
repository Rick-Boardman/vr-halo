import * as T from 'three'

// Use a unit Y axis so callers can scale, rotate and instance a single mesh.
export function profileGeometry(profile){
 if(!Array.isArray(profile)||profile.length<2||profile.length>64)
  throw new RangeError('Expected 2 to 64 sections')
 let previous=-1
 for(const ring of profile){
  if(!Array.isArray(ring)||ring.length<2||ring.length>5||!Array.from(ring).every(Number.isFinite))
   throw new TypeError('Expected numeric cross sections')
  const [y,w,d=w,x=0,z=0]=ring
  if(y<=previous||y<0||y>1||w<=0||d<=0||2*Math.abs(x)+w>1||2*Math.abs(z)+d>1)
   throw new RangeError('Section outside unit bounds or out of order')
  previous=y
 }
 if(profile[0][0]!==0||previous!==1)throw new RangeError('Expected full height')
 const n=32,positions=[],uv=[],indices=[]
 for(const [j,[y,w,d=w,x=0,z=0]] of profile.entries()){
  for(let i=0;i<=n;i++){
   const a=2*Math.PI*(i%n)/n
   positions.push(x+w*.5*Math.sin(a),y-.5,z+d*.5*Math.cos(a))
   uv.push(i/n,y)
   if(j&&i<n){
    const k=(j-1)*(n+1)+i
    indices.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)
   }
  }
 }
 // Duplicate cap vertices for a flat end and planar material coordinates.
 for(const top of [false,true]){
  const [y,w,d=w,x=0,z=0]=top?profile.at(-1):profile[0]
  const center=positions.length/3
  positions.push(x,y-.5,z);uv.push(.5,.5)
  for(let i=0;i<n;i++){
   const a=2*Math.PI*i/n,u=.5*Math.sin(a),v=.5*Math.cos(a)
   positions.push(x+w*u,y-.5,z+d*v);uv.push(.5+u,.5+v)
   const k=center+1+i,m=center+1+(i+1)%n
   indices.push(center,top?k:m,top?m:k)
  }
 }
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 mesh.setIndex(indices)
 mesh.computeVertexNormals()
 const normals=mesh.attributes.normal.array
 for(let j=0;j<profile.length;j++){
  const a=j*(n+1)*3,b=a+n*3
  const v=[0,1,2].map(i=>normals[a+i]+normals[b+i])
  const length=Math.hypot(...v)||1
  for(let i=0;i<3;i++)normals[a+i]=normals[b+i]=v[i]/length
 }
 return mesh
}

// Retain only profiles still used by this frame, including shared instances.
export function geometryPool(primitives){
 const cache=new Map(),used=new Set()
 function resolve(shape){
  if(!Array.isArray(shape)){
   if(typeof shape!=='string'||!Object.hasOwn(primitives,shape))throw new RangeError('Unknown geometry')
   return primitives[shape]
  }
  const key=JSON.stringify(shape)
  used.add(key)
  if(!cache.has(key))cache.set(key,profileGeometry(shape))
  return cache.get(key)
 }
 function finish(){
  for(const [key,mesh] of cache)if(!used.has(key)){mesh.dispose();cache.delete(key)}
  used.clear()
 }
 return {resolve,finish,dispose(){used.clear();finish()}}
}
