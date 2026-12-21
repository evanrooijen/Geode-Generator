import { BufferGeometry, Color, Matrix4, Vector3 } from 'three'

// Estimate local shelter from adjacent triangles without assuming a rectangular grid.
export function shadeSurface(mesh: BufferGeometry, strength: number, interior = false) {
  if (!strength) return
  const { position, normal, color } = mesh.attributes
  const index = mesh.index!.array
  const sum = new Float32Array(position.count), count = new Uint16Array(position.count)
  const point = new Vector3(), n = new Vector3(), delta = new Vector3()
  for(let k=0;k<index.length;k++){
    const i=index[k], j=index[k%3===2?k-2:k+1]
    point.fromBufferAttribute(position,i)
    n.fromBufferAttribute(normal,i)
    delta.fromBufferAttribute(position,j).sub(point).normalize()
    sum[i]+=Math.max(0,n.dot(delta))
    count[i]++
  }
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i).normalize()
    const depth=interior?.7*Math.sqrt((1-point.z)/2):0
    const light=1-strength*Math.min(.9,2.5*sum[i]/count[i]+depth)
    color.setXYZ(i,color.getX(i)*light,color.getY(i)*light,color.getZ(i)*light)
  }
}

// Nearby crystals occlude more of the hemisphere when they rise above
// the sample point. Approximate each prism by a sphere near its shoulder.
export function shadeCrystals(crystals: {matrix: Matrix4; color: Color}[], strength: number) {
  if (!strength) return
  const samples = crystals.map(({matrix}) => {
    const axis = new Vector3().setFromMatrixColumn(matrix, 1)
    const root = new Vector3().setFromMatrixPosition(matrix)
    const radius = new Vector3().setFromMatrixColumn(matrix, 0).length()
    return {
      center: root.clone().addScaledVector(axis, .65),
      point: root.clone().addScaledVector(axis, .48),
      depth: Math.max(0, .5 - .5 * root.z / root.length()),
      normal: axis.normalize(), area: radius * radius
    }
  })
  const delta = new Vector3()
  samples.forEach((s, i) => {
    let blocked = 0
    for (const other of samples) {
      if (s === other) continue
      delta.subVectors(other.center, s.point)
      const d2 = delta.lengthSq()
      if (d2 > .64) continue
      const facing = Math.max(0, delta.dot(s.normal) / Math.sqrt(d2 + .0001))
      blocked += (.15 + facing) * other.area / (other.area + d2) * (1 - d2 / .64)
    }
    const shade = .5 * s.depth + .53 * (1 - Math.exp(-blocked))
    crystals[i].color.multiplyScalar(1 - strength * Math.min(.91, shade))
  })
}
