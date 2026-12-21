import { BufferGeometry, Euler, Matrix4, Vector3 } from 'three'

export const orientation = new Euler(-.11, .1, -.12)
export const minElevation = .025
export const maxElevation = Math.PI / 2 - .01

// Measure the actual rotated vertices; a rotated bounding box floats above the floor.
export function floorHeight(rock: BufferGeometry) {
  const pos = rock.attributes.position
  const rotation = new Matrix4().makeRotationFromEuler(orientation)
  const point = new Vector3()
  let bottom = Infinity
  for (let i = 0; i < pos.count; i++) {
    point.fromBufferAttribute(pos, i).applyMatrix4(rotation)
    bottom = Math.min(bottom, point.y)
  }
  return bottom
}
