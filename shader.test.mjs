import {crystalMaterial} from './src/crystal.ts'
import {crystalGeometry,presets} from './src/geode.ts'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {createStone} from './src/stone.ts'
// Three checks this browser type when generating refraction texture reads.
globalThis.ImageBitmap ??= class ImageBitmap {}
for(const forceWebGL of [false,true]){
 const renderer=new T.WebGPURenderer({canvas:{width:32,height:32},forceWebGL})
 const geometry=new T.BoxGeometry()
 geometry.setAttribute('color',geometry.attributes.position.clone())
 const mesh=new T.Mesh(geometry,createStone())
 const builder=renderer.backend.createNodeBuilder(mesh,renderer)
 builder.camera=new T.PerspectiveCamera()
 builder.scene=new T.Scene()
 builder.lightsNode=renderer.lighting.createNode([new T.DirectionalLight()])
 builder.build()
 assert.match(builder.fragmentShader,forceWebGL?/dFdx\(/:/dpdx\(/)
 assert.match(builder.fragmentShader,/smoothstep\(/)
 assert.match(builder.fragmentShader,/transformedNormalView =/)
 console.log(forceWebGL?'GLSL':'WGSL','stone shader generated')
 for(const mineral of Object.keys(presets)){
   const crystal=new T.InstancedMesh(crystalGeometry(mineral),crystalMaterial(mineral),2)
   crystal.setColorAt(0,new T.Color('purple'))
   const nodes=renderer.backend.createNodeBuilder(crystal,renderer)
   nodes.camera=builder.camera
   nodes.scene=builder.scene
   nodes.lightsNode=renderer.lighting.createNode([new T.DirectionalLight()])
   nodes.build()
   assert.match(nodes.fragmentShader,/vInstanceColor/)
   if(mineral==="pyrite"){assert.equal(crystal.material.metalness,1);assert.equal(crystal.material.transmission,0)}
   else assert.match(nodes.fragmentShader,/transmission/i)
   assert.doesNotMatch(nodes.fragmentShader,/NaN|undefined/)
 }
 console.log('All nine crystal shaders generated')
}
