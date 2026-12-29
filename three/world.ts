import * as THREE from 'three'
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import type { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { Dust } from './dust'
import { Flow } from './flow'
import { light, Matter, studio } from './matter'
import * as S from './scenes'
import { Sky } from './sky'
import { CORE, ORDER, STOPS, VIEWS, type View } from './views'
import { Warp } from './warp'

const FOV = 34
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const RAD = Math.PI / 180
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (v: number) => {
  const x = clamp01(v)
  return x * x * (3 - 2 * x)
}
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))

/** Seconds: the galaxy turns, gathers into the name, the name is held, the machine assembles. */
const GALAXY = 1.15
const GATHER = 1.5
const HOLD = 1.25
const FLIGHT = 2.7

export interface WorldOptions {
  pins: S.Pin[]
  /** Phones and slow machines: fewer grains, no bloom. */
  lite: boolean
  /** Reduced motion: no intro, no drifting. */
  still: boolean
}
export interface Fonts {
  latin: string
  script: string
  hand: string
}

interface Pose {
  pos: THREE.Vector3
  look: THREE.Vector3
  ox: number
  oy: number
}

/** How strong the ribbons are in each chapter: bright on the way, quiet where there is much to read. */
const RIBBON = [0, 0.34, 0.45, 0.5, 0.4, 0, 0.48, 0.3, 0.16, 0.3, 0.3]
const ramp = (l: number[], s: number) => {
  const i = Math.min(l.length - 2, Math.max(0, Math.floor(s)))
  return l[i] + (l[i + 1] - l[i]) * Math.min(1, Math.max(0, s - i))
}

/** One camera flying through every chapter of the page. */
export class World {
  /** Where the page wants to be, in views; `s` is where the camera is. */
  goal = 1
  s = 0
  region = -1
  turn = 0
  walk = 0
  door = 0
  opened = false
  /** Scroll speed in screens per second: the lens widens and the ribbons spread. */
  rush = 0
  /** Accent colours of the chapter on screen, for the page to pick up. */
  tint = { a: new THREE.Color('#ffc24d'), b: new THREE.Color('#5b9bff') }

  readonly lite: boolean
  private still: boolean
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 90)
  private composer: EffectComposer | null = null
  private bloom: UnrealBloomPass | null = null
  private env: THREE.WebGLCubeRenderTarget
  private chapters: S.Chapter[] = []
  private fresh: S.Chapter[] = []
  private matter: Matter
  private dust: Dust
  private flow: Flow
  private sky: Sky
  private warp: Warp
  private flash: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private a: Pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), ox: 0, oy: 0 }
  private b: Pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), ox: 0, oy: 0 }
  private look = new THREE.Vector3()
  private bg = new THREE.Color()
  private c2 = new THREE.Color()
  private t = 0
  private clock = 0
  private gather = 0
  private held = 0
  private intro = 0
  private named = false
  private sTurn = 0
  private sWalk = 0
  private sDoor = 0
  private pulse = 0
  private wave = 9
  private spin = 0
  private zoom = 0
  private want = new THREE.Vector2()
  private ptr = new THREE.Vector2()
  private finger = false
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane()
  private tmp = new THREE.Vector3()
  private w = 1
  private h = 1
  private dpr = 0
  private cap = 2
  private pace = 1 / 60
  private seen = 0
  private calm = 0
  private skip = false
  private s0 = 0
  private speed = 0
  private owed = 0
  private dead = false

  constructor(canvas: HTMLCanvasElement, private o: WorldOptions) {
    this.lite = o.lite
    this.still = o.still
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: o.lite, powerPreference: 'high-performance', stencil: false }))
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.toneMappingExposure = 1.12
    r.info.autoReset = false
    this.env = studio(r)
    this.scene.background = this.bg.set('#02030a')
    this.matter = new Matter()
    this.dust = new Dust(o.lite ? 11000 : 28000)
    this.flow = new Flow(o.lite)
    this.sky = new Sky(o.lite)
    this.warp = new Warp(o.lite ? 70 : 150)
    this.scene.add(this.sky.mesh, this.dust.points, this.flow.mesh, this.camera)
    this.camera.add(this.warp.mesh)
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }))
    this.flash.position.z = -0.5
    this.flash.renderOrder = 99
    this.flash.visible = false
    this.camera.add(this.flash)
  }

  /** Bloom, for machines that can afford it. */
  private async shine() {
    const [{ EffectComposer }, { OutputPass }, { RenderPass }, { UnrealBloomPass }] = await Promise.all([
      import('three/examples/jsm/postprocessing/EffectComposer.js'),
      import('three/examples/jsm/postprocessing/OutputPass.js'),
      import('three/examples/jsm/postprocessing/RenderPass.js'),
      import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
    ])
    if (this.dead) return
    const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 })
    const c = new EffectComposer(this.renderer, target)
    c.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.36, 0.6, 0.9)
    c.addPass(this.bloom)
    c.addPass(new OutputPass())
    this.composer = c
    this.apply()
  }

  /** Builds chapter by chapter in small slices, so the intro and scrolling never stop. */
  async prepare(fonts: Fonts, pause: () => Promise<unknown>) {
    let mark = performance.now()
    const rest = async () => {
      if (performance.now() - mark < (this.lite ? 5 : 8)) return
      await pause()
      if (this.dead) throw new Error('gone')
      mark = performance.now()
    }
    if (!this.lite) await this.shine()
    this.dust.write(fonts.latin)
    this.named = true
    await rest()
    S.setGain(this.lite ? 0.45 : 1)
    const kit: S.Kit = { m: this.matter, q: this.lite ? 0.55 : 1, pins: this.o.pins, rest, ...fonts }
    const filled = this.dust.fill(fonts.latin, rest)
    // The place the reader is looking at comes first.
    const make = [S.hero, S.map, S.subjects, S.room, S.process, S.desk, S.world, S.end]
    const at = [1, 2, 3, 4.5, 6, 7, 8.5, 10]
    const order = make.map((f, i) => ({ f, d: Math.abs(at[i] - this.goal) + (at[i] < this.goal ? 0.4 : 0) })).sort((x, y) => x.d - y.d)
    for (const { f } of order) {
      const c = await f(kit)
      c.group.visible = false
      this.scene.add(c.group)
      if (this.composer) this.renderer.setRenderTarget(this.composer.readBuffer)
      const ready = this.renderer.compileAsync(c.group, this.camera, this.scene)
      this.renderer.setRenderTarget(null)
      await Promise.race([ready.catch(() => {}), new Promise((r) => setTimeout(r, 2500))])
      if (this.dead) return
      this.fresh.push(c)
      await pause()
      if (this.dead) return
      mark = performance.now()
    }
    await filled
  }

  /** Skip what is left of the intro. */
  open(now = false) {
    if (now) {
      this.opened = true
      this.intro = 1
      this.gather = 1
      this.s = this.goal
    } else if (!this.opened && this.chapters.length) {
      this.gather = 1
      this.opened = true
    }
  }
  get ready() {
    return this.intro >= 1
  }

  point(x: number, y: number) {
    this.want.set(x, y)
    this.finger = true
  }
  /** The finger left the glass. */
  lift() {
    this.finger = false
    this.want.set(0, 0)
  }
  /** Turn what is on stage; `v` is in radians. */
  drag(v: number) {
    this.spin = Math.max(-0.35, Math.min(0.35, this.spin * 0.4 + v))
  }

  resize(w: number, h: number, cap: number) {
    this.w = w
    this.h = h
    this.cap = cap
    this.dpr = this.dpr ? Math.min(this.dpr, cap) : cap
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
    this.flow.u.uWide.value = this.w < this.h ? 0.62 : 1.25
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
    const drift = this.still ? 0 : Math.sin(this.t * 0.35) * 1.6
    const az = (v.az + (this.ptr.x * 6 + drift) * amp) * RAD
    const el = (v.el - this.ptr.y * 3.5 * amp) * RAD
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
    if (A === 'hero') this.gate(f)
    else if (A !== 'teachers' && A !== 'void') {
      cam.position.x += m * (i % 2 ? 2.6 : -2.6)
      cam.position.y += m * 1.2
    }
    cam.up.set(m * (i % 2 ? -0.09 : 0.09) * (A === 'void' ? 3 : 1), 1, 0)
    cam.lookAt(this.look)
    this.zoom += (Math.min(1, Math.abs(this.rush) * 0.32) - this.zoom) * 0.08
    cam.fov = FOV + this.zoom * 9
    const p = cam.projectionMatrix.elements
    cam.updateProjectionMatrix()
    p[8] = -(this.a.ox + (this.b.ox - this.a.ox) * e)
    p[9] = -(this.a.oy + (this.b.oy - this.a.oy) * e)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()

    const va = VIEWS[A]
    const vb = VIEWS[B]
    this.bg.set(va.bg).lerp(this.c2.set(vb.bg), e)
    const dist = cam.position.distanceTo(this.look)
    light.uFogC.value.copy(this.bg)
    light.uFog.value.set(Math.max(20, dist + 8), Math.max(46, dist + 34))
    this.tint.a.set(va.a).lerp(this.c2.set(vb.a), e)
    this.tint.b.set(va.b).lerp(this.c2.set(vb.b), e)
    light.uRimA.value.copy(this.tint.a)
    light.uRimB.value.copy(this.tint.b)
    const u = this.dust.u
    u.uA.value.copy(this.tint.a)
    u.uB.value.copy(this.tint.b)
    u.uD.value = s < 0.001 ? smooth(this.gather) * 0.9999 : va.dust + (vb.dust - va.dust) * Math.min(0.9999, f)
    u.uPx.value = this.h * this.dpr * 0.034 * (this.lite ? 1.1 : 1)
    u.uReg.value = this.region
    u.uFar.value = dist
    const inRoom = smooth((s - 4.2) / 0.4) * (1 - smooth((s - 5.3) / 0.4))
    const y = this.sky.u
    this.sky.mesh.position.copy(cam.position)
    y.uBg.value.copy(this.bg)
    y.uA.value.copy(this.tint.a)
    y.uB.value.copy(this.tint.b)
    y.uK.value = 0.42 * smooth(s * 1.4) * (1 - inRoom)
    this.flow.u.uA.value.copy(this.tint.a)
    this.flow.u.uB.value.copy(this.tint.b)
    this.flow.u.uOn.value = ramp(RIBBON, s) * (this.w < this.h * 0.8 ? 0.55 : 1)
    light.uKeyC.value.set('#dfe8ff').multiplyScalar(1.05 - inRoom * 0.75)
    light.uFillC.value.copy(this.tint.b).multiplyScalar(0.8 - inRoom * 0.4)
    const fl = Math.exp(-Math.pow((s - 4.42) / 0.11, 2)) * 0.88
    this.flash.visible = fl > 0.01
    this.flash.material.opacity = fl
  }

  /** From the hero to the map: straight through the middle of the rings, then up and over. */
  private gate(f: number) {
    const P = this.camera.position
    const [x, y, z] = CORE
    const a = this.a.pos
    const b = this.b.pos
    const K = 0.3
    const h = (p: number, q: number, m0: number, m1: number, t: number) => (2 * t ** 3 - 3 * t ** 2 + 1) * p + (t ** 3 - 2 * t ** 2 + t) * m0 + (3 * t ** 2 - 2 * t ** 3) * q + (t ** 3 - t ** 2) * m1
    if (f < K) {
      const t = f / K
      P.set(h(a.x, x, 0, 0, Math.min(1, t * 1.25)), h(a.y, y, 0, 0, Math.min(1, t * 1.25)), h(a.z, z, 0, -62 * K, t))
    } else {
      const t = (f - K) / (1 - K)
      P.set(h(x, b.x, 0, 0, t), h(y, b.y, 0, 0, t), h(z, b.z, -62 * (1 - K), 0, t))
    }
    const on = smooth(f / 0.24)
    this.tmp.set(x, y, z - 14)
    this.look.lerpVectors(this.a.look, this.tmp, on).lerp(this.b.look, smooth((f - 0.27) / 0.6))
  }

  tick(step: number) {
    if (this.dead) return
    this.govern(step)
    // Full pace while something is happening; an even, cooler pace while the page rests.
    this.owed += step
    const busy = Math.abs(this.rush) > 0.03 || this.finger || this.pulse > 0.04 || this.intro < 1 || Math.abs(this.goal - this.s) > 0.002 || Math.abs(this.turn - this.sTurn) + Math.abs(this.walk - this.sWalk) > 0.01
    if (!this.still && this.owed < (this.skip || (this.lite && !busy) ? 1 / 34 : 1 / 68)) return
    const dt = Math.min(0.1, this.owed)
    this.owed = 0
    this.t += this.still ? 0 : dt
    this.clock += dt
    if (!this.opened) {
      if (this.clock > GALAXY && this.named) this.gather = Math.min(1, this.gather + dt / GATHER)
      if (this.gather >= 1) this.held += dt
      if (this.held > HOLD && this.chapters.length) this.opened = true
    }
    if (this.opened && this.intro < 1) {
      this.intro = Math.min(1, this.intro + dt / FLIGHT)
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
    this.spin = damp(this.spin, 0, 2.6, dt)
    this.wave = Math.min(9, this.wave + dt)
    const before = this.s0
    this.s0 = this.s
    // Streaks of light, as fast as the flight itself.
    const v = this.still || this.s < 0.98 ? 0 : (this.s - before) / dt
    this.speed = damp(this.speed, v, 7, dt)
    this.warp.tick(this.s, Math.min(1, Math.max(0, Math.abs(this.speed) * 1.5 - 0.12)), this.tint)
    this.shoot()

    const u = this.dust.u
    u.uT.value = this.t
    u.uPulse.value = this.pulse
    u.uWave.value.w = this.wave
    u.uSweep.value = -13 + this.held * 21
    this.flow.u.uT.value = this.t
    this.sky.u.uT.value = this.t
    this.flow.u.uPush.value = this.pulse + this.zoom * 0.7
    this.camera.updateMatrixWorld()
    if (this.finger) {
      this.camera.getWorldDirection(this.tmp)
      this.plane.setFromNormalAndCoplanarPoint(this.tmp, this.look)
      this.ray.setFromCamera(this.want, this.camera)
      if (this.ray.ray.intersectPlane(this.plane, this.tmp)) u.uPtr.value.lerp(this.tmp, 1 - Math.exp(-dt * 9))
    } else u.uPtr.value.y -= dt * 30

    if (this.fresh.length) this.warm(this.fresh.shift()!)
    S.lamp.clear()
    const f: S.Frame = { t: this.t, dt, s: this.s, open: this.intro, px: this.ptr.x, py: this.ptr.y, region: this.region, turn: this.sTurn, walk: this.sWalk, door: this.sDoor, pulse: this.pulse, drag: this.spin }
    for (const c of this.chapters) {
      c.group.visible = this.s > c.from && this.s < c.to && this.s > 0.02
      if (c.group.visible) c.tick(f)
    }
    this.draw()
  }

  /** Hands a new chapter to the graphics chip through a single pixel, so it does not stutter on arrival. */
  private warm(c: S.Chapter) {
    const r = this.renderer
    const hidden: THREE.Object3D[] = []
    const culled: THREE.Object3D[] = []
    c.group.visible = true
    c.group.traverse((o) => {
      if (!o.visible) hidden.push(o)
      if (o.frustumCulled) culled.push(o)
      o.visible = true
      o.frustumCulled = false
    })
    this.chapters.forEach((q) => (q.group.visible = false))
    r.setRenderTarget(this.composer ? this.composer.readBuffer : null)
    r.setScissorTest(true)
    r.setScissor(0, 0, 1, 1)
    r.render(this.scene, this.camera)
    r.setScissorTest(false)
    r.setRenderTarget(null)
    hidden.forEach((o) => (o.visible = false))
    culled.forEach((o) => (o.frustumCulled = true))
    this.chapters.push(c)
  }

  draw() {
    this.renderer.info.reset()
    if (this.composer) this.composer.render()
    else this.renderer.render(this.scene, this.camera)
  }

  /** Trade sharpness for smoothness on slow machines, and back again. */
  private govern(dt: number) {
    if (this.still || this.intro < 1 || this.fresh.length) return
    this.pace += (Math.min(dt, 0.25) - this.pace) * 0.08
    if (++this.seen < 24) return
    this.seen = 0
    const u = this.dust.u.uKeep
    if (this.pace > 1 / 45) {
      this.calm = 0
      if (this.composer) {
        this.composer.dispose()
        this.bloom!.dispose()
        this.composer = null
      } else if (this.dpr > 0.8) {
        this.dpr = Math.max(0.75, this.dpr * 0.82)
        this.apply()
      } else if (u.value > 0.5) u.value -= 0.25
      else if (this.pace > 1 / 28 && !this.skip) this.skip = true
      this.pace = 1 / 60
    } else if (this.pace < 1 / 56 && this.lite && this.dpr < this.cap && ++this.calm > 40) {
      this.calm = 0
      this.dpr = Math.min(this.cap, this.dpr * 1.12)
      this.apply()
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
    const i = this.renderer.info
    return { calls: i.render.calls, tris: i.render.triangles, programs: i.programs?.length, dpr: this.dpr, s: this.s, bloom: !!this.composer, skip: this.skip, chapters: this.chapters.length }
  }

  dispose() {
    this.dead = true
    this.composer?.dispose()
    this.env.dispose()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
    })
    this.renderer.dispose()
  }
}
