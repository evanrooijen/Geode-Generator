import { BufferGeometry, Color, Matrix4, Vector3 } from 'three'

// Estimate the horizon above each vertex using two rings of surface samples.
// Wrap longitude at the duplicated seam and leave the cut edge open.
export function shadeSurface(mesh: BufferGeometry, columns: number, strength: number, interior = false) {
  if (!strength) return
  const { position, normal, color } = mesh.attributes
  const stride = columns + 1
  const rows = position.count / stride
  const point = new Vector3(), n = new Vector3(), delta = new Vector3()
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i)
    n.fromBufferAttribute(normal, i)
    const x = i % stride, y = Math.floor(i / stride)
    let horizon = 0
    for (let k = 0; k < 8; k++) {
      const dx = Math.round(Math.cos(k * Math.PI / 4))
      const dy = Math.round(Math.sin(k * Math.PI / 4))
      let peak = 0
      for (const fraction of [0.018, 0.045]) {
        const step = Math.max(1, Math.round(columns * fraction))
        const row = y + dy * step
        if (row < 0 || row >= rows) continue
        const j = row * stride + (x + dx * step + columns) % columns
        delta.fromBufferAttribute(position, j).sub(point)
        const distance = delta.length()
        if (distance > 1e-5) peak = Math.max(peak, n.dot(delta) / distance / (1 + distance))
      }
      horizon += peak
    }
    const depth = interior ? Math.sqrt(y / (rows - 1)) : 0
    const light = 1 - strength * Math.min(.9, horizon * .32 + depth * .7)
    color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light)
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
