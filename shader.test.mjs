import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {createStone} from './src/stone.ts'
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
}
