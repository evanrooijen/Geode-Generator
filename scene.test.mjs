import assert from 'node:assert/strict'
import {createGeode,defaults,presets} from './src/geode.ts'
import {floorHeight,orientation,minElevation,maxElevation} from './src/ground.ts'
import {Vector3} from 'three'
for (const software of [true,false]) {
 for (const [i,mineral] of Object.keys(presets).entries()) {
  const settings={...defaults,mineral,seed:1234+i,elongation:i*20}
  const a=createGeode({...settings,occlusion:0},software)
  const b=createGeode({...settings,occlusion:100},software)
  for(const key of ['shell','closed','cavity']){
   assert.deepEqual(a[key].attributes.position.array,b[key].attributes.position.array)
   assert.notDeepEqual(a[key].attributes.color.array,b[key].attributes.color.array)
   assert.ok(b[key].attributes.color.array.every(x=>Number.isFinite(x)&&x>=0))
  }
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
console.log('All six minerals passed at both mesh resolutions')
