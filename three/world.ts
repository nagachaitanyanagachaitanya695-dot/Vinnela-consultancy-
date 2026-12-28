import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { Core, DESK, MOB } from './core'
import { Drift } from './drift'
import { Dust } from './dust'
import { Quality, sharpness } from './quality'
import { Sky } from './sky'
import { Matter, studio } from './matter'
import * as S from './scenes'
import { ORDER, STOPS, VIEWS, type View } from './views'

const FOV = 34
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const RAD = Math.PI / 180
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (v: number) => {
  const x = clamp01(v)
  return x * x * (3 - 2 * x)
}
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

export interface WorldOptions {
  fonts: { latin: string; script: string; hand: string }
  pins: S.Pin[]
  /** Phones and slow machines: fewer grains, no bloom. */
  lite: boolean
  /** Reduced motion: no intro, no drifting. */
  still: boolean
}

interface Pose {
  pos: THREE.Vector3
  look: THREE.Vector3
  ox: number
  oy: number
}

/** One camera flying through every chapter of the page. */
export class World {
  /** Where the page wants to be, in views; `s` is where the camera is. */
  goal = 1
  s = 0
  covered = false
  region = -1
  turn = 0
  walk = 0
  door = 0
  opened = false
  /** Accent colours of the chapter on screen, for the page to pick up. */
  tint = { a: new THREE.Color('#ffc24d'), b: new THREE.Color('#5b9bff') }

  readonly lite: boolean
  private still: boolean
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 90)
  private composer: EffectComposer | null = null
  private bloom: UnrealBloomPass | null = null
  private chapters: S.Chapter[] = []
  private matter: Matter
  private dust: Dust
  private sky: Sky
  private drift: Drift
  private core: Core
  private key = new THREE.DirectionalLight('#dfe8ff', 1.7)
  private fill = new THREE.DirectionalLight('#ffffff', 0.7)
  private flash: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private a: Pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), ox: 0, oy: 0 }
  private b: Pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), ox: 0, oy: 0 }
  private look = new THREE.Vector3()
  private bg = new THREE.Color()
  private c2 = new THREE.Color()
  private t = 0
  private intro = 0
  private gather = 0
  private loaded = 0
  private sTurn = 0
  private sWalk = 0
  private sDoor = 0
  private pulse = 0
  private wave = 9
  private want = new THREE.Vector2()
  private ptr = new THREE.Vector2()
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane()
  private tmp = new THREE.Vector3()
  private w = 1
  private h = 1
  private dpr = 1
  private cap = 2
  /** Watches how long pictures take and picks sharpness and pace to match (as on the KNC site). */
  readonly quality: Quality
  private screen: number
  private slow = 0
  private fast = 0
  private dead = false

  constructor(canvas: HTMLCanvasElement, private o: WorldOptions) {
    this.lite = o.lite
    this.still = o.still
    const sh = sharpness()
    this.quality = new Quality(sh.start, sh.most)
    this.screen = sh.screen
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !o.lite, powerPreference: 'high-performance', stencil: false }))
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.toneMappingExposure = 1.12
    r.info.autoReset = false
    this.scene.environment = studio(r)
    this.scene.background = this.bg.set('#02030a')
    this.scene.fog = new THREE.Fog('#02030a', 24, 62)
    this.matter = new Matter()
    this.dust = new Dust(o.lite ? 5200 : 26000, o.fonts.latin)
    this.key.position.set(-6, 9, 8)
    this.fill.position.set(7, 2, 5)
    this.sky = new Sky(o.lite)
    this.drift = new Drift(this.matter, o.lite)
    this.core = new Core(o.lite)
    this.camera.add(this.core.group)
    this.camera.add(this.sky.mesh)
    this.scene.add(this.drift.group)
    this.scene.add(this.dust.points, this.key, this.key.target, this.fill, this.fill.target, this.camera)
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }))
    this.flash.position.z = -0.5
    this.flash.renderOrder = 99
    this.flash.visible = false
    this.camera.add(this.flash)
    if (!o.lite) {
      const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 })
      this.composer = new EffectComposer(r, target)
      this.composer.addPass(new RenderPass(this.scene, this.camera))
      this.bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.34, 0.6, 0.92)
      this.composer.addPass(this.bloom)
      this.composer.addPass(new OutputPass())
    }
  }

  /** Builds chapter by chapter, giving the browser a frame between each. */
  async prepare(step: (done: number) => void) {
    S.setGain(this.lite ? 0.45 : 1)
    const kit: S.Kit = { m: this.matter, q: this.lite ? 0.6 : 1, pins: this.o.pins, ...this.o.fonts }
    const make = [S.hero, S.map, S.subjects, S.room, S.process, S.desk, S.world]
    for (const [i, f] of make.entries()) {
      const c = f(kit)
      this.chapters.push(c)
      this.scene.add(c.group)
      const seen = this.chapters.map((q) => q.group.visible)
      this.chapters.forEach((q) => (q.group.visible = q === c))
      this.place(ORDER[Math.max(0, Math.floor(c.from + 1.2))], this.a)
      this.camera.position.copy(this.a.pos)
      this.camera.lookAt(this.a.look)
      await this.renderer.compileAsync(this.scene, this.camera).catch(() => {})
      if (this.dead) return
      this.chapters.forEach((q, j) => (q.group.visible = seen[j]))
      step((i + 1) / make.length)
      await frame()
      if (this.dead) return
    }
  }

  /** How much is ready, 0 to 1. The dust writes the name at that pace. */
  load(v: number) {
    this.loaded = v
  }
  /** True once the name can be read. */
  get written() {
    return this.gather > 0.985
  }

  /** Open the book. `now` skips the flight in. */
  open(now = false) {
    this.opened = true
    if (now) {
      this.intro = 1
      this.gather = 1
      this.s = this.goal
    }
  }
  get ready() {
    return this.intro >= 1
  }

  point(x: number, y: number) {
    this.want.set(x, y)
  }

  resize(w: number, h: number, cap: number) {
    this.w = w
    this.h = h
    this.cap = Math.max(1, cap)
    this.dpr = Math.min(this.quality.px, this.cap)
    this.apply()
  }
  private apply() {
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(this.w, this.h, false)
    if (this.composer) {
      this.composer.setPixelRatio(this.dpr)
      this.composer.setSize(this.w, this.h)
      this.bloom!.resolution.set((this.w * this.dpr) / 2, (this.h * this.dpr) / 2)
    }
    this.camera.aspect = this.w / this.h
    this.camera.updateProjectionMatrix()
  }

  private place(name: (typeof ORDER)[number], out: Pose) {
    const v: View = VIEWS[name]
    const port = this.w / this.h < 0.92
    const target = (port && v.mobTarget) || v.target
    const half = (port && v.mobHalf) || v.half
    const [l, t, r, b] = port ? v.mob : v.desk
    const d = Math.max(half[0] / (TAN * (this.w / this.h) * (r - l)), half[1] / (TAN * (b - t)))
    out.look.set(...target)
    if (name === 'process') {
      const i = Math.min(STOPS.length - 2, Math.floor(this.sWalk))
      const f = this.sWalk - i
      const e = smooth(f)
      out.look.x += STOPS[i][0] + (STOPS[i + 1][0] - STOPS[i][0]) * e
      out.look.y += STOPS[i][1] + (STOPS[i + 1][1] - STOPS[i][1]) * e
      out.look.z += (STOPS[i][2] + (STOPS[i + 1][2] - STOPS[i][2]) * e) * 0.6
    }
    const amp = this.still ? 0 : name === 'void' ? 0.4 : 1
    // A slow breathing sway, so the world is never frozen, even with no mouse.
    const az = (v.az + this.ptr.x * 5 * amp + Math.sin(this.t * 0.21) * 2.2 * amp) * RAD
    const el = (v.el - this.ptr.y * 3 * amp + Math.sin(this.t * 0.17 + 1) * 1.3 * amp) * RAD
    out.pos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(out.look)
    out.ox = l + r - 1
    out.oy = 1 - (t + b)
  }

  private shoot() {
    const s = Math.max(0, Math.min(ORDER.length - 1.0001, this.s))
    const i = Math.floor(s)
    const f = s - i
    const e = smooth(f)
    const A = ORDER[i]
    const B = ORDER[i + 1]
    this.place(A, this.a)
    this.place(B, this.b)
    const cam = this.camera
    cam.position.lerpVectors(this.a.pos, this.b.pos, e)
    this.look.lerpVectors(this.a.look, this.b.look, e)
    // Swing a little on the way so the flight is a curve, not a rail.
    const m = Math.sin(f * Math.PI)
    if (A !== 'teachers') {
      cam.position.x += m * (i % 2 ? 2.6 : -2.6)
      cam.position.y += m * 1.2
    }
    cam.up.set(m * (i % 2 ? -0.09 : 0.09), 1, 0)
    cam.lookAt(this.look)
    const p = cam.projectionMatrix.elements
    cam.updateProjectionMatrix()
    p[8] = -(this.a.ox + (this.b.ox - this.a.ox) * e)
    p[9] = -(this.a.oy + (this.b.oy - this.a.oy) * e)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()

    // The golden V, in the camera's own space, centred on this moment's 3D rectangle.
    const port = this.w / this.h < 0.92
    const ra = port ? VIEWS[A].mob : VIEWS[A].desk
    const rb = port ? VIEWS[B].mob : VIEWS[B].desk
    const rw = ra[2] - ra[0] + (rb[2] - rb[0] - (ra[2] - ra[0])) * e
    const rh = ra[3] - ra[1] + (rb[3] - rb[1] - (ra[3] - ra[1])) * e
    const D = 9
    const poses = port ? MOB : DESK
    const pose = this.core.blend(poses[A], poses[B], e)
    const rush = Math.min(1, Math.abs(this.goal - this.s) * 2.5)
    this.core.tick(this.t, pose, D, D * TAN * (this.w / this.h) * rw, D * TAN * rh, this.tint.a, this.tint.b, this.ptr.x, this.ptr.y, rush, smooth((s - 0.35) / 0.65))

    const va = VIEWS[A]
    const vb = VIEWS[B]
    this.bg.set(va.bg).lerp(this.c2.set(vb.bg), e)
    ;(this.scene.fog as THREE.Fog).color.copy(this.bg)
    const dist = cam.position.distanceTo(this.look)
    ;(this.scene.fog as THREE.Fog).near = Math.max(20, dist + 8)
    ;(this.scene.fog as THREE.Fog).far = Math.max(46, dist + 34)
    this.tint.a.set(va.a).lerp(this.c2.set(vb.a), e)
    this.tint.b.set(va.b).lerp(this.c2.set(vb.b), e)
    const k = this.sky.u
    k.uBg.value.copy(this.bg)
    k.uA.value.copy(this.tint.a)
    k.uB.value.copy(this.tint.b)
    k.uT.value = this.t
    k.uK.value = s < 0.9 ? smooth(s / 0.9) : 1
    const u = this.dust.u
    u.uA.value.copy(this.tint.a)
    u.uB.value.copy(this.tint.b)
    u.uD.value = s < 0.001 ? smooth(this.gather) * 0.9999 : va.dust + (vb.dust - va.dust) * Math.min(0.9999, f)
    u.uPx.value = this.h * this.dpr * 0.034 * (this.lite ? 1.25 : 1)
    u.uReg.value = this.region
    u.uFar.value = dist
    this.key.target.position.copy(this.look)
    this.key.position.copy(this.look).add(this.tmp.set(-6, 9, 8))
    this.fill.target.position.copy(this.look)
    this.fill.position.copy(this.look).add(this.tmp.set(8, 1, 3))
    this.fill.color.copy(this.tint.b)
    const inRoom = smooth((s - 4.2) / 0.4) * (1 - smooth((s - 5.3) / 0.4))
    this.key.intensity = 1.5 - inRoom * 1.1
    this.fill.intensity = 0.9 - inRoom * 0.5
    const fl = Math.exp(-Math.pow((s - 4.42) / 0.11, 2)) * 0.88
    this.flash.visible = fl > 0.01
    this.flash.material.opacity = fl
  }

  /** Draw a new picture at every how many refreshes of the screen. */
  get every() {
    return this.still ? 1 : this.quality.every
  }
  /** The screen's refresh gap in ms, measured by the page loop. */
  refresh(gap: number) {
    this.quality.refresh(gap)
  }

  tick(dt: number) {
    if (this.dead) return
    const t0 = performance.now()
    if (this.covered) return
    this.t += this.still ? 0 : dt
    if (!this.opened) this.gather = Math.min(this.loaded, this.gather + dt / 1.5)
    else this.gather = 1
    if (this.opened && this.intro < 1) {
      this.intro = Math.min(1, this.intro + dt / 2.9)
      this.s = Math.min(this.goal, 1) * smooth(this.intro * 1.12)
      if (this.intro >= 1) this.s = Math.min(this.goal, 1)
    } else if (this.opened) {
      const gap = this.goal - this.s
      this.s = this.still ? this.goal : Math.abs(gap) < 0.0004 ? this.goal : this.s + gap * (1 - Math.exp(-dt * 7))
    }
    this.ptr.x = damp(this.ptr.x, this.want.x, 4, dt)
    this.ptr.y = damp(this.ptr.y, this.want.y, 4, dt)
    this.sTurn = this.still ? this.turn : damp(this.sTurn, this.turn, 7, dt)
    this.sWalk = this.still ? this.walk : damp(this.sWalk, this.walk, 6, dt)
    this.sDoor = this.still ? this.door : damp(this.sDoor, Math.max(this.door, smooth((this.s - 4) / 0.35)), 5, dt)
    this.pulse = damp(this.pulse, 0, 2.2, dt)
    this.wave = Math.min(9, this.wave + dt)
    this.shoot()

    const u = this.dust.u
    u.uT.value = this.t
    u.uPulse.value = this.pulse
    u.uWave.value.w = this.wave
    this.camera.updateMatrixWorld()
    this.camera.getWorldDirection(this.tmp)
    this.plane.setFromNormalAndCoplanarPoint(this.tmp, this.look)
    this.ray.setFromCamera(this.want, this.camera)
    if (!this.lite && this.ray.ray.intersectPlane(this.plane, this.tmp)) u.uPtr.value.lerp(this.tmp, 1 - Math.exp(-dt * 9))

    this.drift.tick(this.t, this.camera.position)
    const f: S.Frame = { t: this.t, dt, s: this.s, open: this.intro, px: this.ptr.x, py: this.ptr.y, region: this.region, turn: this.sTurn, walk: this.sWalk, door: this.sDoor, pulse: this.pulse }
    for (const c of this.chapters) {
      c.group.visible = this.s > c.from && this.s < c.to
      if (c.group.visible) c.tick(f)
    }
    this.draw()
    this.govern(dt, performance.now() - t0)
  }

  draw() {
    this.renderer.info.reset()
    if (this.composer) this.composer.render()
    else this.renderer.render(this.scene, this.camera)
  }

  /** Trade sharpness and pace for smoothness on slow machines, and back again. */
  private govern(dt: number, busy: number) {
    if (this.still || this.intro < 1) return
    if (!this.quality.frame(dt, busy)) return
    const px = Math.min(this.quality.px, this.cap)
    if (Math.abs(px - this.dpr) > 0.01) {
      this.dpr = px
      this.apply()
    }
    // The richest extras go first when the device struggles.
    this.drift.group.visible = !this.quality.lite
    if (this.quality.lite && this.composer) {
      this.composer.dispose()
      this.bloom!.dispose()
      this.composer = null
    }
  }

  /** What is under the pointer: an id set by a chapter, or null. */
  pick(x: number, y: number) {
    const hot = this.chapters.filter((c) => c.group.visible).flatMap((c) => c.hot ?? [])
    this.ray.setFromCamera(this.tmp2(x, y), this.camera)
    const h = this.ray.intersectObjects(hot, false)[0]
    return h ? (h.object.userData.id as string | number) : null
  }
  private v2 = new THREE.Vector2()
  private tmp2(x: number, y: number) {
    return this.v2.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2)
  }

  /** A ripple through the dust from a point on screen. */
  tap(x: number, y: number) {
    this.ray.setFromCamera(this.tmp2(x, y), this.camera)
    this.camera.getWorldDirection(this.tmp)
    this.plane.setFromNormalAndCoplanarPoint(this.tmp, this.look)
    if (this.ray.ray.intersectPlane(this.plane, this.tmp)) this.dust.u.uWave.value.set(this.tmp.x, this.tmp.y, this.tmp.z, 0)
    this.wave = 0
    this.pulse = 1
  }

  get stats() {
    const i = this.renderer.info.render
    return { calls: i.calls, tris: i.triangles, dpr: this.dpr, s: this.s, bloom: !!this.composer }
  }

  /** Stop for good without touching the GPU: used after the context was lost, when its objects are gone anyway. */
  abandon() {
    this.dead = true
  }

  dispose() {
    this.dead = true
    this.composer?.dispose()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
    })
    this.renderer.dispose()
  }
}
