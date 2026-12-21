import {MeshPhysicalNodeMaterial, Color} from 'three/webgpu'
import {positionGeometry, positionLocal, mx_noise_float, vec3, float, varyingProperty} from 'three/tsl'
import type {Mineral} from './geode.ts'

// Art-directed optical parameters in specimen units.
const optics = {
  amethyst: [1.54,.38,.16,.29,'#ae74dc'],
  quartz: [1.54,.62,.11,.64,'#e1f3fc'],
  citrine: [1.54,.46,.14,.36,'#ffb451'],
  celestite: [1.62,.35,.19,.41,'#8dc6ef'],
  calcite: [1.59,.23,.23,.3,'#f8c5ac'],
  agate: [1.54,.12,.28,.19,'#9bced7']
} as const

export function crystalMaterial(mineral:Mineral,wire=false){
  const [ior,transmission,roughness,attenuationDistance,tint]=optics[mineral]
  const material=new MeshPhysicalNodeMaterial({
    vertexColors:true,wireframe:wire,ior,roughness,metalness:0,
    transmission:wire?0:transmission,attenuationDistance,attenuationColor:new Color(tint)
  })
  // Geometry height is normalized before instancing. Specimen coordinates
  // keep clouds and inclusions continuous across neighboring crystals.
  const p=positionGeometry
  const cloud=mx_noise_float(positionLocal.mul(9))
  const height=p.y.add(cloud.mul(.14)).clamp()
  const clear=height.smoothstep(.15,.83)
  const zone=height.mul(31).add(p.x.mul(1.7)).sin().mul(.07).add(.93)
  const speck=mx_noise_float(positionLocal.mul(84)).smoothstep(.48,.68)
  const seam=p.y.add(p.z.mul(.22)).add(cloud.mul(.12)).sub(.56).abs()
  const fracture=float(1).sub(seam.smoothstep(.002,.016)).mul(cloud.smoothstep(-.2,.27))
  // Three multiplies the node output by the instance tint and baked AO.
  // Lift the weaker channels at the base to give it a milky appearance.
  const pigment=varyingProperty('vec3','vInstanceColor')
  const milk=vec3(1).div(pigment.max(.035).pow(.68))
  material.colorNode=clear.mix(milk,vec3(zone)).mul(float(1).sub(speck.mul(.43))).add(fracture.mul(.46))
  material.roughnessNode=float(roughness).add(float(1).sub(clear).mul(.22))
    .add(speck.mul(.23)).add(fracture.mul(.15))
  if(!wire){
    material.transmissionNode=clear.mul(.84).add(.16).mul(transmission)
      .mul(float(1).sub(fracture.mul(.7))).mul(float(1).sub(speck.mul(.68)))
    material.thicknessNode=float(.21).sub(height.mul(.12)).add(cloud.mul(.035))
  }
  return material
}
