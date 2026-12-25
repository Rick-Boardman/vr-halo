import { Vector3, Matrix4 } from 'three'

// Capture in the neutral pose. Each sample retains a vertex index so a
// clip or procedural controller can deform the skin without rebuilding it.
export function skinnedContacts(root,{floor,height,cell=height*.045,band=height*.11}){
 if(![floor,height,cell,band].every(Number.isFinite)||height<=0||cell<=0||band<0)
  throw new RangeError('Invalid support sampling dimensions')
 const local=new Matrix4(),point=new Vector3(),samples=[],groups=[]
 function update(){
  root.parent?.updateWorldMatrix(true,false)
  // SkinnedMesh updates its inverse bind matrix in updateMatrixWorld.
  root.updateMatrixWorld(true)
  local.copy(root.matrixWorld).invert()
 }
 function vertex(mesh,i){
  return mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).applyMatrix4(local)
 }
 update()
 root.traverse(mesh=>{
  if(!mesh.isSkinnedMesh)return
  const cells=new Map(),joints=new Map()
  for(let i=0;i<mesh.geometry.attributes.position.count;i++){
   const {x,y,z}=vertex(mesh,i)
   if(y>floor+band)continue
   const key=Math.floor(x/cell)+','+Math.floor(z/cell)
   if(!cells.has(key)||y<cells.get(key).y)cells.set(key,{mesh,i,y})
  }
  for(const sample of cells.values()){
   const joint=mesh.geometry.attributes.skinIndex.getX(sample.i)
   if(!joints.has(joint)){
    const group={mesh,joint,point:new Vector3()}
    groups.push(group)
    joints.set(joint,group)
   }
   sample.group=joints.get(joint)
   samples.push(sample)
  }
 })
 if(!samples.length)throw new Error('No skinned contact samples')
 return {groups,cell,measure(){
  update()
  let ground=Infinity
  for(const group of groups)group.point.y=Infinity
  for(const {mesh,i,group} of samples){
   const p=vertex(mesh,i)
   if(p.y<group.point.y)group.point.copy(p)
   ground=Math.min(ground,p.y)
  }
  return ground
 }}
}
