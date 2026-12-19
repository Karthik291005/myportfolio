import { BoxGeometry, BufferGeometry, Group, Matrix4, Mesh, Quaternion, Vector3, Euler, type Material } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const m = new Matrix4()
const e = new Euler()
const q = new Quaternion()
const one = new Vector3(1, 1, 1)

/** Box whose texture keeps a constant real-world density. */
export function metricBox(w: number, h: number, d: number, tile: number) {
  const g = new BoxGeometry(w, h, d)
  const uv = g.attributes.uv
  const sizes = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) uv.setXY(f * 4 + v, (uv.getX(f * 4 + v) * sizes[f][0]) / tile, (uv.getY(f * 4 + v) * sizes[f][1]) / tile)
  return g
}

/**
 * Collects static parts and merges them into one mesh per material, which is
 * what keeps a detailed station down to a few dozen draw calls.
 */
export class Batch {
  private parts = new Map<Material, BufferGeometry[]>()
  private stack: Matrix4[] = [new Matrix4()]

  constructor(private tiles: Map<Material, number> = new Map()) {}

  /** Runs `build` in a moved and turned coordinate system. */
  at(x: number, y: number, z: number, ry: number, build: () => void, rx = 0, rz = 0) {
    const next = new Matrix4().compose(new Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), one)
    this.stack.push(next.premultiply(this.stack.at(-1)!))
    build()
    this.stack.pop()
  }
  add(material: Material, geometry: BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    m.compose(new Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one).premultiply(this.stack.at(-1)!)
    g.applyMatrix4(m)
    const list = this.parts.get(material)
    if (list) list.push(g)
    else this.parts.set(material, [g])
  }
  box(material: Material, w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.add(material, metricBox(w, h, d, this.tiles.get(material) ?? 4), x, y, z, rx, ry, rz)
  }
  build({ cast = false, receive = true } = {}) {
    const group = new Group()
    for (const [material, list] of this.parts) {
      const mesh = new Mesh(mergeGeometries(list), material)
      mesh.castShadow = cast && !material.transparent
      mesh.receiveShadow = receive
      mesh.matrixAutoUpdate = false
      group.add(mesh)
      list.forEach((g) => g.dispose())
    }
    this.parts.clear()
    return group
  }
}
