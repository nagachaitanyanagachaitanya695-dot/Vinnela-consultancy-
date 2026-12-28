import * as THREE from 'three'
import type { ViewName } from './views'

/**
 * The Vineela "V" — an open book seen from its end — as one big golden
 * centrepiece that stays with the visitor through the whole page. It lives in
 * the camera's own space, so it never disappears behind a scene, and each
 * chapter gives it a place, a size and a pose.
 */

/** Where the V sits in a chapter: across its 3D rectangle (-1..1), how tall (share of that rectangle), how far the two halves open, how much it leans. */
export interface Pose {
  x: number
  y: number
  size: number
  open: number
  lean: number
  turn: number
}
type Poses = Record<ViewName, Pose>
const P = (x: number, y: number, size: number, open: number, lean = 0, turn = 0): Pose => ({ x, y, size, open, lean, turn })

export const DESK: Poses = {
  void: P(0, 0.05, 0.55, 0, 0, 0),
  hero: P(0.42, 0.08, 0.62, 0.15, 0.1, -0.35),
  states: P(-0.78, 0.62, 0.26, 0.35, 0.2, 0.5),
  subjects: P(0, 0.02, 0.5, 0.75, -0.08, 0),
  teachers: P(-0.62, -0.45, 0.34, 0.3, 0.15, 0.6),
  schools: P(0.62, -0.45, 0.34, 0.3, 0.15, -0.6),
  process: P(0, 0.72, 0.22, 0.5, 0, 0),
  register: P(-0.6, -0.5, 0.42, 0.95, 0.12, 0.35),
  about: P(-0.35, 0.15, 0.4, 0.2, 0.08, 0.3),
  contact: P(0.1, 0.05, 0.6, 0.55, -0.1, -0.4),
  end: P(0, 0.05, 0.75, 1.1, 0, 0),
}
export const MOB: Poses = {
  void: P(0, 0, 0.5, 0, 0, 0),
  hero: P(0.05, 0.05, 0.78, 0.15, 0.08, -0.3),
  states: P(0.62, 0.72, 0.3, 0.35, 0.2, 0.5),
  subjects: P(0.6, 0.4, 0.36, 0.75, -0.05, -0.4),
  teachers: P(0.55, 0.6, 0.36, 0.3, 0.15, 0.6),
  schools: P(-0.55, 0.6, 0.36, 0.3, 0.15, -0.6),
  process: P(0.68, -0.7, 0.3, 0.5, 0, -0.3),
  register: P(0.62, 0.86, 0.22, 0.95, 0.1, -0.3),
  about: P(0.7, -0.8, 0.28, 0.2, 0.08, 0.3),
  contact: P(0.66, 0.8, 0.3, 0.55, -0.1, -0.3),
  end: P(0, 0.05, 0.8, 1.1, 0, 0),
}

function half(side: 1 | -1) {
  // The logo's two strokes, in a 48 unit box, turned into shapes centred on the V's tip.
  const pts: [number, number][] =
    side === 1
      ? [[25.2, 45], [45, 13.6], [45, 5.2], [36.6, 5.2], [25.2, 23.2]]
      : [[22.8, 45], [3, 13.6], [3, 5.2], [11.4, 5.2], [22.8, 23.2]]
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2((x - 24) / 20, (45 - y) / 20)))
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 1 })
  g.translate(0, 0, -0.21)
  g.computeVertexNormals()
  return g
}

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export class Core {
  readonly group = new THREE.Group()
  private spin = new THREE.Group()
  private left: THREE.Mesh
  private right: THREE.Mesh
  private rings: THREE.Mesh[] = []
  private beads: THREE.InstancedMesh
  private glow: THREE.Sprite
  private shine: THREE.Sprite
  private ringMat: THREE.MeshBasicMaterial
  private dummy = new THREE.Object3D()
  private pose: Pose = { ...DESK.void }

  constructor(lite: boolean) {
    const gold = new THREE.MeshPhysicalMaterial({
      color: '#ffc24d',
      metalness: 1,
      roughness: 0.22,
      clearcoat: lite ? 0 : 0.9,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.8,
      emissive: '#3a1d00',
      fog: false,
    })
    const goldDark = gold.clone()
    goldDark.color.set('#d99a2b')
    this.right = new THREE.Mesh(half(1), gold)
    this.left = new THREE.Mesh(half(-1), goldDark)
    // Both halves hinge on the V's tip, like the spine of a book.
    this.spin.add(this.left, this.right)
    this.group.add(this.spin)

    this.ringMat = new THREE.MeshBasicMaterial({ color: '#ffc24d', transparent: true, opacity: 0.85, fog: false, depthWrite: false })
    const seg = lite ? 96 : 160
    for (const [r, t] of [[1.55, 0.012], [1.95, 0.008], [2.35, 0.005]] as const) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, seg), this.ringMat)
      this.rings.push(m)
      this.group.add(m)
    }
    const n = lite ? 9 : 15
    this.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), n)
    this.group.add(this.beads)

    const tex = glowTexture()
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#ffb63a', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    this.glow.scale.setScalar(5.2)
    this.glow.position.z = -0.8
    this.glow.renderOrder = 1
    this.shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#ffffff', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    this.shine.scale.setScalar(1.6)
    this.shine.position.set(0, -0.1, 0.1)
    this.group.add(this.glow, this.shine)
    this.group.traverse((o) => (o.frustumCulled = false))
  }

  /** Blend two chapter poses. */
  blend(a: Pose, b: Pose, e: number) {
    const p = this.pose
    for (const k of Object.keys(p) as (keyof Pose)[]) p[k] = a[k] + (b[k] - a[k]) * e
    return p
  }

  /**
   * Place the V for this frame. `halfH` and `halfW` are the half height and width, in camera space at `depth`,
   * of the chapter's 3D rectangle; the camera's projection is already centred on it.
   */
  tick(t: number, p: Pose, depth: number, halfW: number, halfH: number, a: THREE.Color, b: THREE.Color, ptrX: number, ptrY: number, rush: number, visible: number) {
    const g = this.group
    g.visible = visible > 0.01
    if (!g.visible) return
    const s = p.size * halfH * 2 * (0.6 + 0.4 * visible)
    g.position.set(p.x * halfW, p.y * halfH, -depth)
    g.scale.setScalar(s / 4.4)
    // Lean towards the pointer, turn slowly, and swing a little faster while the page is scrolled.
    this.spin.rotation.set(p.lean + ptrY * 0.18 + Math.sin(t * 0.6) * 0.04, p.turn + Math.sin(t * 0.35) * 0.45 + ptrX * 0.35 + rush * 0.6, Math.sin(t * 0.5) * 0.03)
    const o = p.open * 0.55 + Math.sin(t * 0.9) * 0.025
    this.left.rotation.set(0, o, 0)
    this.right.rotation.set(0, -o, 0)
    this.left.position.y = this.right.position.y = -1
    this.ringMat.color.copy(a)
    this.ringMat.opacity = 0.75 * visible
    this.rings.forEach((r, i) => {
      r.rotation.set(Math.PI / 2 + 0.35 + i * 0.32 + Math.sin(t * 0.3 + i) * 0.08, t * (0.18 + i * 0.07) * (i % 2 ? -1 : 1), 0.2 * i + rush * 0.4)
    })
    const n = this.beads.count
    for (let i = 0; i < n; i++) {
      const r = this.rings[i % 3]
      const ang = t * (0.5 + (i % 3) * 0.15) * (i % 2 ? -1 : 1) + (i / n) * Math.PI * 2
      const rad = (r.geometry as THREE.TorusGeometry).parameters.radius
      this.dummy.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, 0).applyEuler(r.rotation)
      this.dummy.scale.setScalar(0.8 + 0.4 * Math.sin(t * 3 + i))
      this.dummy.updateMatrix()
      this.beads.setMatrixAt(i, this.dummy.matrix)
    }
    this.beads.instanceMatrix.needsUpdate = true
    ;(this.glow.material as THREE.SpriteMaterial).color.copy(a).lerp(b, 0.35)
    ;(this.glow.material as THREE.SpriteMaterial).opacity = (0.4 + 0.12 * Math.sin(t * 1.3)) * visible
    ;(this.shine.material as THREE.SpriteMaterial).opacity = Math.min(1, p.open) * 0.7 * visible
  }

  dispose() {
    this.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
  }
}
