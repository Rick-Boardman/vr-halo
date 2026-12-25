import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {skinnedContacts} from '../src/skinned-contacts.js'

test('contact follows skin deformation in root coordinates',()=>{
 const root=new T.Group(),bone=new T.Bone(),geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0],3))
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Array(8).fill(0),4))
 geo.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0,1,0,0,0],4))
 const mesh=new T.SkinnedMesh(geo)
 root.add(mesh)
 mesh.add(bone)
 mesh.bind(new T.Skeleton([bone]))
 const probe=skinnedContacts(root,{height:1,floor:0})
 assert.equal(probe.measure(),0)
 root.position.y=7
 bone.position.y=.25
 assert.equal(probe.measure(),.25)
 assert.equal(probe.groups[0].point.y,.25)
 assert.throws(()=>skinnedContacts(root,{height:0,floor:0}))
})
