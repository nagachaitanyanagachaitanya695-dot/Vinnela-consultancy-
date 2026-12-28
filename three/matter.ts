import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GLYPHS } from './data/glyphs'

export type Mat = 'gold' | 'chrome' | 'blue' | 'sky' | 'white' | 'ink' | 'red' | 'green' | 'wood' | 'pink' | 'glass' | 'amber' | 'glowBlue' | 'glowGold' | 'glowPink' | 'glowMint' | 'glowWhite'

/** Dark studio with long softboxes: gives metal and gloss their bright edges. */
export function studio(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene()
  s.background = new THREE.Color('#04060f')
  const panel = (c: string, k: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  panel('#ffffff', 9, 7, 2.2, 0, 7, 2)
  panel('#4b7bff', 10, 2, 9, -8, 1, 1)
  panel('#ffb23e', 11, 1.6, 8, 8, 0, -1)
  panel('#ffffff', 5, 1, 6, 5, 2, 7)
  panel('#8fa6d8', 0.75, 12, 6, -1, 2.5, 9)
  panel('#ffffff', 5, 1.2, 5, -5.5, 3.5, 6.5)
  panel('#7ad8ff', 4, 6, 1, -3, -5, 6)
  panel('#ff5c9d', 3, 5, 1, 4, -4, -6)
  const p = new THREE.PMREMGenerator(renderer)
  const t = p.fromScene(s, 0.03).texture
  p.dispose()
  s.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    ;(m.material as THREE.Material)?.dispose()
  })
  return t
}

export class Matter {
  of: Record<Mat, THREE.Material>
  halo: THREE.CanvasTexture
  constructor() {
    const std = (color: string, metalness: number, roughness: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 1.15, ...o })
    const glow = (c: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: true, fog: true })
    this.of = {
      gold: std('#ffb63a', 1, 0.24, { emissive: '#ff9a1f', emissiveIntensity: 0.1 }),
      chrome: std('#dfe8ff', 1, 0.12),
      blue: std('#1c46ff', 0.35, 0.2),
      sky: std('#3fa9ff', 0.3, 0.22),
      white: std('#c9d1e6', 0.05, 0.36),
      ink: std('#0b1030', 0.55, 0.28),
      red: std('#e0263f', 0.25, 0.26),
      green: std('#10a66a', 0.3, 0.25),
      wood: std('#8a4a22', 0.08, 0.42),
      pink: std('#ff4f93', 0.3, 0.24),
      glass: std('#9cc4ff', 0.1, 0.04, { transparent: true, opacity: 0.24, envMapIntensity: 2.4, depthWrite: false, side: THREE.DoubleSide }),
      amber: std('#ffa21f', 0.1, 0.1, { transparent: true, opacity: 0.78, emissive: '#ff7a00', emissiveIntensity: 0.9 }),
      glowBlue: glow('#4f86ff', 2.3),
      glowGold: glow('#ffb63a', 2.1),
      glowPink: glow('#ff5c9d', 2.1),
      glowMint: glow('#4df0c0', 1.9),
      glowWhite: glow('#ffffff', 1.7),
    }
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, 'rgba(255,255,255,1)')
    r.addColorStop(0.2, 'rgba(255,255,255,.42)')
    r.addColorStop(0.5, 'rgba(255,255,255,.1)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
    this.halo = new THREE.CanvasTexture(c)
  }
  /** Soft light around a bright thing. */
  aura(color: string, size: number, opacity = 0.6) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.halo, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    s.scale.setScalar(size)
    return s
  }
}

const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s))
export { M as at }

/** Collects geometry by material and welds it into a few meshes. */
export class Thing {
  private bag = new Map<Mat, THREE.BufferGeometry[]>()
  constructor(private q = 1) {}
  add(mat: Mat, geo: THREE.BufferGeometry, m?: THREE.Matrix4) {
    const g = geo.index ? geo.toNonIndexed() : geo
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
    g.clearGroups()
    if (m) g.applyMatrix4(m)
    const l = this.bag.get(mat)
    if (l) l.push(g)
    else this.bag.set(mat, [g])
    return this
  }
  private n = (v: number) => Math.max(6, Math.round(v * this.q))
  box(mat: Mat, w: number, h: number, d: number, m?: THREE.Matrix4, r = 0.04) {
    return this.add(mat, new RoundedBoxGeometry(w, h, d, this.q < 1 ? 1 : 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m)
  }
  cyl(mat: Mat, r1: number, r2: number, h: number, m?: THREE.Matrix4, seg = 36) {
    return this.add(mat, new THREE.CylinderGeometry(r1, r2, h, seg > 8 ? this.n(seg) : seg), m)
  }
  ball(mat: Mat, r: number, m?: THREE.Matrix4, seg = 32) {
    return this.add(mat, new THREE.SphereGeometry(r, this.n(seg), this.n(seg * 0.7)), m)
  }
  ring(mat: Mat, R: number, r: number, m?: THREE.Matrix4, seg = 80, arc = Math.PI * 2) {
    return this.add(mat, new THREE.TorusGeometry(R, r, this.n(10), this.n(seg), arc), m)
  }
  turn(mat: Mat, pts: [number, number][], m?: THREE.Matrix4, seg = 48) {
    return this.add(mat, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), this.n(seg)), m)
  }
  tube(mat: Mat, pts: [number, number, number][], r: number, m?: THREE.Matrix4, seg = 60) {
    return this.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), this.n(seg), r, 8), m)
  }
  slab(mat: Mat, pts: [number, number][], d: number, m?: THREE.Matrix4, bevel = 0.03, holes: [number, number][][] = []) {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
    for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))))
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: this.q < 1 ? 1 : 3, curveSegments: 1 })
    g.translate(0, 0, -d / 2)
    return this.add(mat, g, m)
  }
  /** A solid letter, `size` units tall. */
  glyph(mat: Mat, key: keyof typeof GLYPHS, size: number, d = 0.3, m?: THREE.Matrix4) {
    const cs = (GLYPHS[key] as readonly (readonly number[])[]).map((c) => {
      const p: THREE.Vector2[] = []
      for (let i = 0; i < c.length; i += 2) p.push(new THREE.Vector2(c[i] * size, c[i + 1] * size))
      return p
    })
    const area = cs.map((c) => THREE.ShapeUtils.area(c))
    const big = area.reduce((a, b, i) => (Math.abs(b) > Math.abs(area[a]) ? i : a), 0)
    const sign = Math.sign(area[big])
    const shapes = cs.filter((_, i) => Math.sign(area[i]) === sign).map((c) => new THREE.Shape(c))
    cs.forEach((c, i) => {
      if (Math.sign(area[i]) === sign) return
      const host = shapes.find((s) => inside(c[0], s.getPoints(1))) ?? shapes[0]
      host.holes.push(new THREE.Path(c))
    })
    const b = size * 0.028
    const g = new THREE.ExtrudeGeometry(shapes, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: this.q < 1 ? 1 : 3, curveSegments: 1 })
    g.translate(0, 0, -d / 2)
    return this.add(mat, g, m)
  }
  /** Raw geometry, to nest one object in another. */
  parts() {
    return [...this.bag].flatMap(([k, l]) => l.map((g) => [k, g] as const))
  }
  build(matter: Matter) {
    const g = new THREE.Group()
    for (const [k, list] of this.bag) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), matter.of[k])
      if (k === 'glass') mesh.renderOrder = 3
      g.add(mesh)
      list.forEach((l) => l.dispose())
    }
    return g
  }
}

function inside(p: THREE.Vector2, poly: THREE.Vector2[]) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}
