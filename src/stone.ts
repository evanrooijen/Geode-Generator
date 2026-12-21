import { MeshStandardNodeMaterial } from 'three/webgpu'
import { positionLocal, positionView, normalView, mx_noise_float, vec3, float } from 'three/tsl'

// Local coordinates keep the surface continuous across the shell.
export function createStone() {
  const material = new MeshStandardNodeMaterial({vertexColors:true, roughness:.95})
  const grit = mx_noise_float(positionLocal.mul(37)).add(.5).clamp()
  const footprint = positionLocal.fwidth().length().mul(134)
  const grain = mx_noise_float(positionLocal.mul(134)).add(.5).clamp()
  const fine = footprint.smoothstep(.6, 2).mix(grain, .5)
  const pits = float(1).sub(grit.smoothstep(.1,.29))
  const relief = grit.mul(.009).add(fine.mul(.003)).sub(pits.mul(.008))
  const tint = grit.mul(.53).add(fine.mul(.52)).add(.48).sub(pits.mul(.36))
  material.colorNode = vec3(tint).add(vec3(.14,.125,.095).mul(fine.smoothstep(.77,.96)))
  material.roughnessNode = pits.mul(.12).add(.92).sub(fine.mul(.21)).clamp(.65,1)
  const dx = positionView.dFdx(), dy = positionView.dFdy()
  const rx = dy.cross(normalView), ry = normalView.cross(dx)
  const det = dx.dot(rx)
  const slope = rx.mul(relief.dFdx()).add(ry.mul(relief.dFdy()))
  material.normalNode = normalView.sub(slope.mul(det.sign()).div(det.abs().max(1e-9))).normalize()
  return material
}
