import assert from 'node:assert/strict'
import {createGeode,crystalGeometry,defaults,presets} from './src/geode.ts'
import {floorHeight,orientation,minElevation,maxElevation} from './src/ground.ts'
import {Vector3} from 'three'
for (const software of [true,false]) {
 for (const [i,mineral] of Object.keys(presets).entries()) {
  const settings={...defaults,mineral,seed:1234+i,elongation:(i%6)*20}
  const a=createGeode({...settings,occlusion:0},software)
  const b=createGeode({...settings,occlusion:100},software)
  for(const key of ['shell','closed','cavity']){
   assert.deepEqual(a[key].attributes.position.array,b[key].attributes.position.array)
   assert.notDeepEqual(a[key].attributes.color.array,b[key].attributes.color.array)
   assert.ok(b[key].attributes.color.array.every(x=>Number.isFinite(x)&&x>=0))
  }
  assert.deepEqual(a.crystals.map(c=>c.matrix.elements),b.crystals.map(c=>c.matrix.elements))
  assert.equal(new Set(a.crystals.map(c=>c.variant)).size,3)
  assert.ok(a.crystals.every(c=>c.matrix.determinant()>0))
  assert.ok(b.crystals.every((c,j)=>c.color.r<a.crystals[j].color.r))
  for(const rock of [a.shell,a.closed]){
   const y=floorHeight(rock)
   const pos=rock.attributes.position
   let gap=Infinity
   for(let j=0;j<pos.count;j++)gap=Math.min(gap,new Vector3().fromBufferAttribute(pos,j).applyEuler(orientation).y-y)
   assert.ok(Math.abs(gap)<1e-6)
   for(const pitch of [minElevation,maxElevation])for(const distance of [3.4,13]){
    assert.ok(.1+distance*Math.sin(pitch)-.1>y+.22)
   }
  }
 }
}
console.log('All nine minerals passed at both mesh resolutions')

// Validate watertight geometry across the hard material seams by position.
function validateSurface(parts){
 const edges=new Map()
 const ids=new Map()
 for(const mesh of parts){
  const pos=mesh.attributes.position
  const indices=mesh.index.array
  const verts=Array.from({length:pos.count},(_,i)=>{
   const key=new Vector3().fromBufferAttribute(pos,i).toArray().map(x=>Math.round(x*1e6)).join(',')
   if(!ids.has(key))ids.set(key,ids.size)
   return ids.get(key)
  })
  for(let i=0;i<indices.length;i+=3){
   for(let j=0;j<3;j++){
    const a=verts[indices[i+j]],b=verts[indices[i+(j+1)%3]]
    assert.notEqual(a,b)
    const key=Math.min(a,b)*1000000+Math.max(a,b)
    const pair=edges.get(key)??[0,0]
    pair[a<b?0:1]++
    edges.set(key,pair)
   }
  }
 }
 for(const [a,b] of edges.values())assert.ok(a===1&&b===1,'unpaired or inconsistently wound edge')
}
for(const software of [true,false]){
 for(const opening of [10,72,100]){
  const g=createGeode({...defaults,opening},software)
  validateSurface([g.shell,g.rim,g.cavity])
  validateSurface([g.closed])
 }
}
console.log('Closed rock and cutaway are watertight at all tested opening sizes')
for(const seed of [0,42819,2147483647]){
 const settings={...defaults,seed,roughness:100,thickness:5,opening:100,elongation:100}
 const g=createGeode(settings,true)
 validateSurface([g.shell,g.rim,g.cavity])
 const a=g.shell.attributes.position,b=g.cavity.attributes.position
 for(let i=0;i<a.count;i++){
   const outer=new Vector3().fromBufferAttribute(a,i)
   const inner=new Vector3().fromBufferAttribute(b,i)
   assert.ok(outer.length()>inner.length())
 }
 const full=createGeode(settings)
 assert.deepEqual(g.crystals.map(c=>c.matrix.elements),full.crystals.map(c=>c.matrix.elements))
}
console.log('Maximum weathering preserves wall thickness and matching crystal placements')
for(const mineral of ['fluorite','pyrite','vanadinite']){
 for(const variant of [0,1,2]){
  const crystal=crystalGeometry(mineral,65,variant)
  const {position,normal}=crystal.attributes
  crystal.setIndex(Array.from({length:position.count},(_,i)=>i))
  validateSurface([crystal])
  for(let i=0;i<normal.count;i++){
   assert.ok(new Vector3().fromBufferAttribute(normal,i).length()>.99)
  }
 }
}
console.log('New mineral crystal variants have closed meshes and valid face normals')
