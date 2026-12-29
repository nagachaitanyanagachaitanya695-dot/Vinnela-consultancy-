import * as THREE from 'three'
import { STATES, type P2 } from './data/south-india'
import { MAP, MAP_KEYS, mapPoint } from './dust'
import { Thing, at, gloss, light, neon, type Mat, type Matter } from './matter'
import { beads, mirror, neonRing } from './studio'
import * as O from './objects'
import { CORE, FLOORS, STOPS, Z, type V3 } from './views'

/** What every chapter can read on each frame. */
export interface Frame {
  t: number
  dt: number
  s: number
  /** 0 while loading, 1 once the opening is over. */
  open: number
  px: number
  py: number
  region: number
  turn: number
  walk: number
  door: number
  /** Jumps to 1 on a tap and fades. */
  pulse: number
  /** Turn given by dragging a finger or the mouse sideways, this frame. */
  drag: number
}
export interface Chapter {
  group: THREE.Group
  from: number
  to: number
  tick(f: Frame): void
  /** Things that can be pointed at, each with `userData.id`. */
  hot?: THREE.Object3D[]
}
/** An opening on the map: its city, and the places of its state and subject in their lists. */
export interface Pin {
  city: string
  region: number
  subject: number
}
export interface Kit {
  pins: Pin[]
  /** Lets the browser draw a frame when the current slice of work has taken long enough. */
  rest: () => Promise<void>
  m: Matter
  q: number
  latin: string
  script: string
  hand: string
}

export const REGION_COLORS = ['#ff5c9d', '#ffc24d', '#ff7a45', '#35e0a0', '#a6e84a', '#ffffff']
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const smooth = (v: number) => {
  const x = clamp(v)
  return x * x * (3 - 2 * x)
}
const back = (v: number) => {
  const x = clamp(v) - 1
  return 1 + 2.4 * x * x * x + 1.4 * x * x
}
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))

/** The one lamp of the scene. The brightest claim in a frame wins. */
const lampC = new THREE.Color()
export const lamp = {
  best: 0,
  clear() {
    lamp.best = 0
    light.uLampC.value.setRGB(0, 0, 0)
  },
  at(o: THREE.Object3D, x: number, y: number, z: number, color: string, k: number) {
    if (k <= lamp.best) return
    lamp.best = k
    o.updateWorldMatrix(true, false)
    light.uLampP.value.set(x, y, z).applyMatrix4(o.matrixWorld)
    light.uLampC.value.copy(lampC.set(color)).multiplyScalar(k)
  },
}

/** A line of light with a pulse travelling along it. */
export function beam(color: string, base = 0.25, speed = 0.35) {
  return new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uT: { value: 0 }, uOn: { value: 1 }, uTo: { value: 1 }, uBase: { value: base }, uV: { value: speed } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU; uniform vec3 uC; uniform float uT, uOn, uTo, uBase, uV;
      void main(){ float h = fract(vU.x - uT * uV); float p = pow(h, 14.) * 2.6; float lit = step(vU.x, uTo);
        gl_FragColor = vec4(uC * (uBase * mix(.16, 1., lit) + p * lit) * uOn, 1.);
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
}

/** Phones blend light straight into the screen's colour space, which reads brighter. */
let gain = 1
export const setGain = (v: number) => (gain = v)

/** Soft cone or column of light. */
function shaft(color: string, opacity: number, topFade = true) {
  return new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color).multiplyScalar(gain) }, uO: { value: opacity }, uTop: { value: topFade ? 1 : 0 } },
    vertexShader: 'varying vec2 vU; varying vec3 vN, vV; void main(){ vU = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec2 vU; varying vec3 vN, vV; uniform vec3 uC; uniform float uO, uTop;
      void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float v = mix(smoothstep(0., .25, vU.y) * smoothstep(1., .5, vU.y), pow(1. - vU.y, 1.5), uTop);
        gl_FragColor = vec4(uC * e * v * uO, 1.);
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
}

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/* ------------------------------------------------------------------ hero */

/** How far the studio floor lies below the heart of the hero. */
const DOWN = CORE[1] - FLOORS.hero

/** Upright South India in glossy paint, one colour for each state. */
const wallMap: O.Maker = (t) => {
  const paint = ['pink', 'paint', 'orange', 'green', 'lime'] as const
  MAP_KEYS.forEach((key, i) => t.slab(paint[i], (STATES[key] as P2[]).map(([x, y]) => [x - 3.25, y]), 0.34, at(0, 0, i * 0.05), 0.016))
  t.cyl('white', 0.13, 0.13, 0.5, at(0.27, -1.12, 0.12, Math.PI / 2), 20)
}
const chalks: O.Maker = (t) => {
  const stick = (m: Mat, x: number, z: number, ry: number) => {
    t.cyl(m, 0.15, 0.135, 0.98, at(x, -DOWN + 0.15, z, 0, ry, Math.PI / 2), 28)
  }
  stick('eraser', -1.62, 1.75, 0.18)
  stick('green', 1.1, 1.95, -0.85)
  stick('white', 2.45, 1.05, 0.5)
}

/** The night studio: a teacher's things in front of a ring of neon. Scroll, and they part so the camera can fly through the ring. */
export async function hero(k: Kit): Promise<Chapter> {
  const group = new THREE.Group()
  const root = new THREE.Group()
  root.position.set(...CORE)
  group.add(root)
  const few = k.q < 1
  const ring = neonRing(2.72, '#ffae2e', '#4f86ff', { few, floor: -DOWN, r: 0.036 })
  ring.group.position.z = -3.4
  root.add(ring.group)
  await k.rest()

  // Resting place, turn, size; `away` is the way out when the camera comes through; `sky` floats, the rest stands.
  interface Piece { g: THREE.Group; p: V3; r: V3; s: number; away: V3; from: V3; sky: number }
  const set: Piece[] = []
  const put = async (mk: O.Maker, p: V3, r: V3, s: number, away: V3, from: V3, sky = 0) => {
    const g = O.make(k.m, mk, k.q)
    if (!few || mk !== wallMap) mirror(k.m, g)
    root.add(g)
    set.push({ g, p, r, s, away, from, sky })
    await k.rest()
  }
  await put(O.cap, [0.12, 0.72, 0.5], [0.5, 0.02, -0.1], 1.42, [0.6, 5.5, 1], [0, 7, 2], 1)
  await put(O.pencil, [-1.6, 0.34, -0.35], [0.1, 0.3, 0.42], 1.76, [-6, 1, 0], [-9, 5, 0], 0.7)
  await put(O.globe, [-0.42, -DOWN + 1.02, 1.0], [0, 0.4, 0], 0.95, [-3.4, -1.4, 2.4], [-4, 5, 5])
  await put(O.calculator, [1.6, -DOWN + 1.2, 0.15], [0.02, -0.38, 0], 1.34, [6, -0.6, 0.6], [8, 3, 2])
  await put(wallMap, [1.95, 1.5, -2.5], [0, -0.3, -0.05], 0.62, [6.5, 2.4, -1], [9, 1, -4], 0.4)
  await put(chalks, [0, 0, 0], [0, 0, 0], 1, [0, -1.6, 5], [0, 4, 0])
  const air = beads(k.m, few ? 42 : 96, few, (_, r) => {
    const a = r() * 6.283
    const d = 1.7 + r() * 1.9
    return [Math.cos(a) * d * 1.12, Math.max(-DOWN + 0.35, Math.sin(a) * d * 0.95 + 0.25), (r() - 0.55) * 4, 0.028 + r() ** 3 * 0.12]
  })
  root.add(air)
  const wash = k.m.aura('#2f59ff', 11, 0.16)
  wash.position.set(-2.4, 0.4, -6)
  const wash2 = k.m.aura('#ffab3a', 8, 0.2)
  wash2.position.set(2.6, -0.6, -4.4)
  // Large soft sprites cost phones the most, and the dark wall already carries this light.
  if (!few) root.add(wash, wash2)
  // A ring of light that leaves the middle on every tap.
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, few ? 64 : 110), neon('#ffd58a', 1.6, { add: true }))
  shock.visible = false
  shock.position.z = -1
  root.add(shock)
  const hit = new THREE.Mesh(new THREE.SphereGeometry(2.5, 12, 8), new THREE.MeshBasicMaterial({ visible: false }))
  hit.userData.id = 'core'
  root.add(hit)
  await k.rest()

  let swing = 0
  let spin = 0
  let wave = 1
  let was = 0
  return {
    group,
    from: -1,
    to: 1.62,
    hot: [hit],
    tick(f) {
      // 0 while the things stand together, 1 when the way through the ring is free.
      const gone = smooth((f.s - 1.015) / 0.15)
      swing = clamp(swing + f.drag * 1.3, -0.95, 0.95) * Math.exp(-f.dt * 1.3)
      spin = (spin + f.drag * 3 + f.dt * f.pulse * 9) * Math.exp(-f.dt * 0.9)
      root.rotation.y = (swing + f.px * 0.13 + Math.sin(f.t * 0.23) * 0.05) * (1 - gone)
      set.forEach((q, i) => {
        // Everything is flung in from outside, one after the other.
        const e = back((f.open - 0.1 - i * 0.075) * 1.9)
        const late = 1 - clamp((f.open - 0.1 - i * 0.075) * 1.75)
        const far = late * late
        const hop = q.sky ? f.pulse * 0.3 : Math.abs(Math.sin(f.pulse * 3.1)) * 0.34
        const air = q.sky * Math.sin(f.t * (0.8 + i * 0.13) + i * 1.7)
        q.g.position.set(q.p[0] + q.away[0] * gone + q.from[0] * far, q.p[1] + q.away[1] * gone + q.from[1] * far + air * 0.09 + hop, q.p[2] + q.away[2] * gone + q.from[2] * far)
        q.g.rotation.set(q.r[0] + air * 0.05 - q.sky * f.py * 0.16, q.r[1] + q.sky * (Math.sin(f.t * 0.45 + i) * 0.16 + f.px * 0.25), q.r[2] + q.sky * Math.sin(f.t * 0.6 + i) * 0.045)
        if (i === 0) q.g.rotation.y += spin + far * 7
        if (i === 1) q.g.rotateY(f.t * 0.35 + spin)
        if (i === 2) q.g.rotation.y += f.t * 0.3 + spin * 1.6 + far * 5
        if (i === 3) q.g.rotation.y += Math.sin(f.t * 0.4) * 0.1 + spin * 0.12
        q.g.scale.setScalar(Math.max(0.0001, q.s * Math.min(1.12, e)))
      })
      const on = smooth((f.open - 0.05) * 2.2)
      // The neon stutters once as it is switched on.
      const tubeOn = on * (f.open < 0.34 && f.open > 0.24 ? 0.35 + 0.65 * Math.abs(Math.sin(f.open * 190)) : 1)
      ring.set(tubeOn * (0.94 + 0.06 * Math.sin(f.t * 1.9)) + f.pulse * 0.35)
      ring.group.scale.setScalar(0.4 + 0.6 * back(f.open * 1.8) + f.pulse * 0.05 + gone * 0.12)
      ;(wash.material as THREE.SpriteMaterial).opacity = 0.16 * on * (1 - gone)
      ;(wash2.material as THREE.SpriteMaterial).opacity = 0.2 * on * (1 - gone)
      air.scale.setScalar(Math.max(0.0001, back((f.open - 0.35) * 1.8) * (1 + gone * 1.5 + f.pulse * 0.16)))
      air.rotation.z = Math.sin(f.t * 0.12) * 0.12 + f.pulse * 0.1
      lamp.at(root, 2.9, 1.5, 2.6, '#ffb04a', 1.5 * on * (1 - gone) + f.pulse)
      if (f.pulse > was + 0.3) wave = 0
      was = f.pulse
      wave = Math.min(1, wave + f.dt * 1.25)
      shock.visible = wave < 1 && gone < 0.5
      if (shock.visible) {
        shock.scale.setScalar(0.7 + (1 - (1 - wave) ** 3) * 3.6)
        ;(shock.material as THREE.ShaderMaterial).uniforms.uO.value = (1 - wave) ** 2 * 0.9
      }
    },
  }
}

/* ------------------------------------------------------------------- map */

/** Latitude and longitude of cities that openings are likely to be in. */
const CITIES: Record<string, [number, number]> = {
  hyderabad: [17.39, 78.49], warangal: [17.97, 79.59], karimnagar: [18.44, 79.13], nizamabad: [18.67, 78.09], khammam: [17.25, 80.15],
  guntur: [16.3, 80.44], vijayawada: [16.51, 80.65], visakhapatnam: [17.69, 83.22], tirupati: [13.63, 79.42], kurnool: [15.83, 78.04], nellore: [14.44, 79.99], rajahmundry: [17.0, 81.78], ongole: [15.5, 80.04], anantapur: [14.68, 77.6],
  bengaluru: [12.97, 77.59], mysuru: [12.3, 76.64], mangaluru: [12.91, 74.86], hubballi: [15.36, 75.12], belagavi: [15.85, 74.5], kalaburagi: [17.33, 76.83],
  chennai: [13.08, 80.2], coimbatore: [11.02, 76.96], madurai: [9.93, 78.12], tiruchirappalli: [10.79, 78.7], salem: [11.66, 78.15], vellore: [12.92, 79.13],
  kochi: [9.93, 76.27], thiruvananthapuram: [8.52, 76.94], kozhikode: [11.26, 75.78], thrissur: [10.53, 76.21],
  puducherry: [11.94, 79.81],
}
/** Used when a city is not in the list above. */
const MIDDLE: P2[] = [[3.0, 2.3], [3.4, 1.0], [1.6, 0.6], [2.7, -1.6], [1.6, -1.9], [3.52, -1.12]]
const onMap = ([lat, lon]: [number, number]): P2 => [(lon - 74.05) * 0.559 + 0.31, (lat - 8.08) * 0.58 - 3.31]
const place = (o: Pin): P2 => {
  const c = CITIES[o.city.trim().toLowerCase()]
  return c ? onMap(c) : MIDDLE[o.region]
}

export async function map(k: Kit): Promise<Chapter> {
  const group = new THREE.Group()
  group.position.z = Z.map
  const H = 0.3
  const plates = [...MAP_KEYS, 'py' as const].map((key, i) => {
    const pts: P2[] = key === 'py' ? Array.from({ length: 20 }, (_, j) => [3.52 + Math.cos((j / 20) * 6.283) * 0.13, -1.12 + Math.sin((j / 20) * 6.283) * 0.13] as P2) : (STATES[key] as P2[])
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2((x - 3.25) * MAP, y * MAP)))
    const g = new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 1 })
    g.rotateX(-Math.PI / 2)
    const col = new THREE.Color(REGION_COLORS[i])
    const cap = gloss({ color: col.clone().lerp(new THREE.Color('#0d1a3f'), 0.3), metal: 0.25, rough: 0.2, env: 0.95 })
    const rim = neon(col, 0.9)
    const m = new THREE.Mesh(g, [cap, rim])
    m.userData.id = i
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...mapPoint(p, H + 0.035)))), neon(col, 1))
    m.add(line)
    group.add(m)
    return { m, cap, rim, col, up: 0 }
  })
  const drops = beads(k.m, k.q < 1 ? 26 : 60, k.q < 1, (_, r) => {
    const a = r() * 6.283
    const d = 7.6 + r() * 5
    return [Math.cos(a) * d, FLOORS.states + 0.5 + r() * 3.4, Math.sin(a) * d - 1, 0.05 + r() ** 3 * 0.24]
  })
  group.add(drops)
  const under = k.m.aura('#1f7bff', 24, 0.3)
  under.position.set(0, -3, -1)
  group.add(under)

  const spots = k.pins.map((o) => ({ p: place(o), r: o.region, mk: O.SUBJECT_OBJECTS[o.subject], s: 0.4 }))
  await k.rest()
  const pins: { g: THREE.Group; thing: THREE.Group; ring: THREE.Mesh; wave: THREE.Mesh; r: number; s: number }[] = []
  for (const { p, r, mk, s } of spots) {
    const g = new THREE.Group()
    g.position.set(...mapPoint(p, H))
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.05, 3, 20, 1, true), shaft('#ffd27a', 1.5))
    ray.position.y = 1.5
    const thing = O.make(k.m, mk, k.q)
    thing.scale.setScalar(s)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.014, 6, 40), k.m.of('glowGold'))
    ring.rotation.x = Math.PI / 2
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 56), neon('#ffc24d', 1, { add: true }))
    wave.rotation.x = -Math.PI / 2
    wave.position.y = 0.03
    g.add(ray, thing, ring, wave)
    group.add(g)
    pins.push({ g, thing, ring, wave, r, s })
    await k.rest()
  }
  // Lines of light from Vineela's home in Guntur to each opening.
  const home = mapPoint(onMap(CITIES.guntur), H + 0.06)
  const arcs = spots.map(({ p: c }) => {
    const a = new THREE.Vector3(...home)
    const b = new THREE.Vector3(...mapPoint(c, H + 0.06))
    const mid = a.clone().add(b).multiplyScalar(0.5).setY(1.1 + a.distanceTo(b) * 0.22)
    const mat = beam('#ffc24d', 0.5, 0.45)
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 40, 0.022, 6), mat))
    return mat
  })
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), k.m.of('glowGold'))
  star.position.set(home[0], home[1] + 0.3, home[2])
  group.add(star)
  return {
    group,
    from: 1.3,
    to: 2.85,
    hot: plates.map((p) => p.m),
    tick(f) {
      const near = smooth(1 - Math.abs(f.s - 2) * 0.9)
      plates.forEach((p, i) => {
        const on = i === f.region ? 1 : 0
        p.up = damp(p.up, on, 6, f.dt)
        p.m.position.y = -0.0 + p.up * 0.42 + Math.sin(f.t * 0.8 + i * 1.3) * 0.02 - (1 - near) * (1.4 + i * 0.6)
        p.cap.uniforms.uGlow.value.copy(p.col).multiplyScalar(0.13 + p.up * 0.5)
        p.rim.uniforms.uC.value.copy(p.col).multiplyScalar(0.8 + p.up * 1.4)
      })
      for (const [i, p] of pins.entries()) {
        const up = plates[p.r].up
        const e = back((near - 0.45 - i * 0.08) * 2.4)
        p.g.position.y = H + plates[p.r].m.position.y
        p.thing.position.y = 0.72 + up * 0.35 + Math.sin(f.t * 1.4 + i) * 0.06
        p.thing.rotation.y = f.t * 0.7 + i
        p.g.scale.setScalar(Math.max(0.0001, e * (1 + up * 0.35)))
        const w = (f.t * 0.5 + i * 0.33) % 1
        p.wave.scale.setScalar(0.3 + w * 1.1)
        ;(p.wave.material as THREE.ShaderMaterial).uniforms.uO.value = (1 - w) * 0.8
      }
      star.rotation.y = f.t
      arcs.forEach((a, i) => {
        a.uniforms.uT.value = f.t + i * 0.7
        a.uniforms.uTo.value = smooth(near * 2 - 0.9)
      })
    },
  }
}

/* -------------------------------------------------------------- subjects */

export const RING = 8
export async function subjects(k: Kit): Promise<Chapter> {
  const group = new THREE.Group()
  group.position.z = Z.ring
  const n = O.SUBJECT_OBJECTS.length
  const tint = ['#4f86ff', '#ffb63a', '#ff5c9d', '#4df0c0'].map((c) => new THREE.Color(c))
  const col = (i: number, v: number) => tint[i % 4].clone().multiplyScalar(v)
  const flat = (R: number, r: number) => new THREE.TorusGeometry(R, r, 8, k.q < 1 ? 40 : 72).rotateX(Math.PI / 2)
  const glowMat = neon('#ffffff')
  const inner = new THREE.InstancedMesh(flat(0.95, 0.016), glowMat, n)
  const outer = new THREE.InstancedMesh(flat(1.3, 0.01), glowMat, n)
  const metal = new THREE.InstancedMesh(flat(1.12, 0.045), k.m.of('chrome'), n)
  const disc = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 0.94, 0.05, 36), k.m.of('ink'), n)
  for (const m of [inner, outer, metal, disc]) {
    m.frustumCulled = false
    group.add(m)
  }
  const few = k.q < 1
  const hoop = neonRing(6.1, '#ff5c9d', '#6f7bff', { few, floor: FLOORS.subjects - 2.1, r: 0.05, k: 0.85 })
  hoop.group.position.set(0, 2.1, -4.5)
  group.add(hoop.group)
  group.add(
    beads(k.m, few ? 34 : 90, few, (_, r) => {
      const a = r() * 6.283
      const d = 3 + r() * 9
      return [Math.cos(a) * d, FLOORS.subjects + 0.4 + r() * 6, Math.sin(a) * d - 4, 0.04 + r() ** 3 * 0.2]
    }),
  )
  const things: { g: THREE.Group; hit: THREE.Mesh; big: number; twin: THREE.Mesh[] }[] = []
  for (const [i, mk] of O.SUBJECT_OBJECTS.entries()) {
    const g = O.make(k.m, mk, k.q)
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.05, 8, 6), new THREE.MeshBasicMaterial({ visible: false }))
    hit.userData.id = i
    g.add(hit)
    group.add(g)
    things.push({ g, hit, big: 0, twin: mirror(k.m, g) })
    await k.rest()
  }
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.9, 3.4, 40, 1, true), shaft('#b98bff', 0.55))
  cone.position.set(0, 0.35, RING)
  const glow = k.m.aura('#5a3bff', 20, 0.4)
  glow.position.set(0, 1.5, -6)
  const glow2 = k.m.aura('#ff3d8b', 12, 0.2)
  glow2.position.set(7, -1, -2)
  group.add(cone, glow, glow2)
  const m4 = new THREE.Matrix4()
  const v = new THREE.Vector3()
  const q0 = new THREE.Quaternion()
  const sc = new THREE.Vector3()
  return {
    group,
    from: 2,
    to: 3.85,
    hot: things.map((t) => t.hit),
    tick(f) {
      const near = smooth(1 - Math.abs(f.s - 3) * 0.95)
      things.forEach(({ g }, i) => {
        let d = (((i - f.turn) % n) + n) % n
        if (d > n / 2) d -= n
        const T = things[i]
        T.big = damp(T.big, Math.abs(d) < 0.5 ? 1 : 0, 7, f.dt)
        const a = (d / n) * Math.PI * 2
        const R = RING * (0.35 + 0.65 * near)
        const x = Math.sin(a) * R
        const z = Math.cos(a) * R
        g.visible = Math.abs(d) < (few ? 3.2 : 6.5)
        for (const w of T.twin) w.visible = Math.abs(d) < (few ? 1.5 : 4.5)
        const s = (0.74 + T.big * 0.42) * near
        g.position.set(x, 0.1 + T.big * 0.22 + Math.sin(f.t * 1.1 + i) * 0.06, z)
        g.rotation.y = a * 0.6 + Math.sin(f.t * 0.5 + i) * 0.45 + T.big * (Math.sin(f.t * 0.7) * 0.35 + f.px * 0.5) + f.pulse * 3 * T.big
        g.rotation.x = T.big * -f.py * 0.25
        g.scale.setScalar(Math.max(0.0001, s))
        const p = 0.72 + T.big * 0.4
        m4.compose(v.set(x, -1.22, z), q0, sc.set(p, 1, p))
        disc.setMatrixAt(i, m4)
        m4.compose(v.set(x, -1.17, z), q0, sc.set(p, p, p))
        inner.setMatrixAt(i, m4)
        metal.setMatrixAt(i, m4)
        m4.compose(v.set(x, -1.24 - Math.sin(f.t * 1.4 + i) * 0.03, z), q0, sc.set(p, p, p))
        outer.setMatrixAt(i, m4)
        inner.setColorAt(i, col(i, 0.9 + T.big * 1.6))
        outer.setColorAt(i, col(i, 0.5 + T.big * 1.4))
      })
      for (const m of [inner, outer, metal, disc]) {
        m.instanceMatrix.needsUpdate = true
        if (m.instanceColor) m.instanceColor.needsUpdate = true
      }
    },
  }
}

/* ------------------------------------------------------ door + classroom */

function boardArt(k: Kit) {
  return canvas(1536, 700, (g) => {
    const b = g.createLinearGradient(0, 0, 1536, 700)
    b.addColorStop(0, '#0f3a33')
    b.addColorStop(1, '#0a2a2b')
    g.fillStyle = b
    g.fillRect(0, 0, 1536, 700)
    g.globalAlpha = 0.05
    g.fillStyle = '#fff'
    for (let i = 0; i < 70; i++) {
      g.save()
      g.translate((i * 397) % 1536, (i * 211) % 700)
      g.rotate((i % 7) * 0.4 - 1)
      g.fillRect(-160, -18, 320, 36)
      g.restore()
    }
    g.globalAlpha = 0.94
    g.fillStyle = '#fdfaf0'
    g.strokeStyle = '#fdfaf0'
    g.lineCap = 'round'
    g.lineWidth = 6
    g.font = `400 150px ${k.hand}`
    g.textAlign = 'center'
    g.fillText('Good morning, teacher!', 768, 215)
    g.strokeStyle = '#ffd27a'
    g.beginPath()
    for (let x = 0; x <= 900; x += 10) g.lineTo(318 + x, 262 + Math.sin(x / 26) * 5)
    g.stroke()
    g.textAlign = 'left'
    g.font = `400 78px ${k.hand}`
    g.fillStyle = '#ffd27a'
    g.fillText('a² + b² = c²', 90, 420)
    g.fillStyle = '#9fe8ff'
    g.fillText('H₂O + CO₂', 90, 540)
    g.fillStyle = '#ffa6c9'
    g.fillText('E = mc²', 1130, 420)
    g.strokeStyle = '#fdfaf0'
    g.lineWidth = 5
    for (let i = 0; i < 3; i++) {
      g.save()
      g.translate(770, 470)
      g.rotate((i * Math.PI) / 3)
      g.beginPath()
      g.ellipse(0, 0, 165, 52, 0, 0, 7)
      g.stroke()
      g.restore()
    }
    g.fillStyle = '#ffd27a'
    g.beginPath()
    g.arc(770, 470, 17, 0, 7)
    g.fill()
    g.strokeStyle = '#9fe8ff'
    g.beginPath()
    for (let x = 0; x <= 290; x += 5) g.lineTo(1130 + x, 560 - Math.sin(x / 23) * 46)
    g.stroke()
    g.font = `700 92px ${k.script}`
    g.fillStyle = '#fdfaf0'
    g.fillText('నమస్కారం', 90, 655)
  })
}

function planks() {
  const t = canvas(512, 1024, (g) => {
    for (let i = 0; i < 6; i++) {
      const l = 15 + ((i * 7) % 6)
      g.fillStyle = `hsl(24 38% ${l}%)`
      g.fillRect(i * 86, 0, 86, 1024)
      g.strokeStyle = 'rgba(0,0,0,.18)'
      for (let j = 0; j < 9; j++) {
        g.beginPath()
        const x = i * 86 + 6 + j * 9
        for (let y = 0; y <= 1024; y += 64) g.lineTo(x + Math.sin(y / 120 + i * 3 + j) * 3, y)
        g.stroke()
      }
      g.fillStyle = 'rgba(0,0,0,.6)'
      g.fillRect(i * 86, 0, 3, 1024)
      g.fillRect(i * 86, (i * 311) % 1024, 86, 3)
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(7.6, 3.4)
  return t
}

export async function room(k: Kit): Promise<Chapter> {
  const group = new THREE.Group()
  group.position.z = Z.room
  // The door.
  const door = new THREE.Group()
  group.add(door)
  const W = 1.45
  const H = 5.3
  const fr = new Thing(k.q)
  for (const s of [-1, 1]) {
    fr.box('gold', 0.2, H + 0.3, 0.42, at(s * (W + 0.12), (H + 0.3) / 2, 0), 0.05)
    fr.box('ink', 0.5, H + 0.7, 0.3, at(s * (W + 0.42), (H + 0.7) / 2, -0.02), 0.04)
  }
  fr.box('gold', W * 2 + 0.44, 0.2, 0.42, at(0, H + 0.12, 0), 0.05)
  fr.box('ink', W * 2 + 1.34, 0.5, 0.3, at(0, H + 0.46, -0.02), 0.04)
  fr.slab('gold', [[-1.5, 0], [1.5, 0], [0, 0.72]], 0.2, at(0, H + 0.78, 0), 0.03)
  fr.box('ink', W * 2 + 1.9, 0.16, 1.3, at(0, -0.08, 0.3), 0.03)
  fr.box('ink', W * 2 + 2.7, 0.16, 2.1, at(0, -0.24, 0.6), 0.03)
  const frame = fr.build(k.m)
  mirror(k.m, frame)
  door.add(frame)
  const leaf = (s: 1 | -1) => {
    const t = new Thing(k.q)
    t.box('wood', W, H, 0.12, at((-s * W) / 2, H / 2, 0), 0.02)
    for (const [y, h] of [[0.95, 1.4], [2.75, 1.7], [4.5, 1.1]]) {
      t.box('wood', W - 0.36, h, 0.17, at((-s * W) / 2, y, 0), 0.05)
      t.box('gold', W - 0.3, 0.02, 0.15, at((-s * W) / 2, y + h / 2 + 0.04, 0), 0.005)
    }
    t.tube('gold', [[-s * (W - 0.16), 2.0, 0.1], [-s * (W - 0.16), 2.05, 0.26], [-s * (W - 0.16), 2.75, 0.26], [-s * (W - 0.16), 2.8, 0.1]], 0.035)
    const g = t.build(k.m)
    g.position.x = s * W
    mirror(k.m, g)
    door.add(g)
    return g
  }
  const L = leaf(-1)
  const R = leaf(1)
  await k.rest()
  const glare = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 2, H),
    new THREE.ShaderMaterial({
      uniforms: { uO: { value: 1 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec2 vU; uniform float uO; void main(){ float d = length((vU - vec2(.5,.36)) * vec2(1.,1.25)); vec3 c = mix(vec3(1.9,1.5,.9), vec3(1.1,.42,.09), smoothstep(0.,.75,d)); gl_FragColor = vec4(c, uO);
        #include <colorspace_fragment>
      }`,
      transparent: true,
    }),
  )
  glare.position.set(0, H / 2, -0.4)
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), new THREE.ShaderMaterial({
    uniforms: { uO: { value: 1 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform float uO; void main(){ float w = mix(.17, .5, 1.-vU.y); float a = smoothstep(w, w*.45, abs(vU.x-.5)) * pow(vU.y, 3.); gl_FragColor = vec4(vec3(1.,.62,.24) * a * uO, 1.);
      #include <colorspace_fragment>
    }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }))
  rays.scale.set(10, 9, 1)
  rays.rotation.x = -Math.PI / 2
  rays.position.set(0, 0.02, 4.7)
  const halo = k.m.aura('#ff9d3d', 15, 0.6)
  halo.position.set(0, 2.8, -1.2)
  door.add(glare, rays, halo)

  // The classroom behind it.
  const cls = new THREE.Group()
  group.add(cls)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 30), gloss({ map: planks(), rough: 0.34, metal: 0.12, env: 0.5, lit: 0.45 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, -9)
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(46, 12), gloss({ color: '#1c2c50', rough: 0.95, env: 0.2, lit: 0.7 }))
  wall.position.set(0, 6, -20.2)
  cls.add(floor, wall)
  await k.rest()
  const bt = boardArt(k)
  await k.rest()
  const board = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.19), gloss({ map: bt, rough: 0.6, env: 0.4, glow: 0.4 }))
  board.position.set(0, 3.35, -19.96)
  cls.add(board)
  const st = new Thing(k.q)
  st.box('wood', 7.4, 0.2, 0.22, at(0, 5.04, -19.95), 0.04)
  st.box('wood', 7.4, 0.2, 0.34, at(0, 1.66, -19.9), 0.04)
  for (const s of [-1, 1]) st.box('wood', 0.2, 3.5, 0.22, at(s * 3.6, 3.35, -19.95), 0.04)
  for (let i = 0; i < 4; i++) st.cyl((['white', 'pink', 'gold', 'sky'] as const)[i], 0.035, 0.035, 0.3, at(-1 + i * 0.42, 1.79, -19.78, 0, 0, Math.PI / 2 + 0.1 * i), 10)
  // The table waiting for its teacher.
  const T = at(1.7, 0, -17.2, 0, -0.12, 0)
  st.box('wood', 2.7, 0.12, 1.15, at(0, 1.12, 0).premultiply(T), 0.03)
  st.box('wood', 2.5, 0.72, 0.08, at(0, 0.72, 0.46).premultiply(T), 0.02)
  for (const s of [-1, 1]) st.box('wood', 0.12, 1.1, 1.0, at(s * 1.2, 0.55, 0).premultiply(T), 0.02)
  const books = [['blue', 0.9, 0.1], ['red', 0.8, 0.12], ['gold', 0.7, 0.09]] as const
  books.reduce((y, [c, w, h], i) => {
    st.box(c, w, h, 0.56, at(-0.75, y + h / 2, 0, 0, i * 0.18 - 0.1).premultiply(T), 0.015)
    return y + h
  }, 1.18)
  const apple = at(-0.75, 1.62, 0.02).premultiply(T)
  st.ball('red', 0.14, apple, 20)
  st.cyl('wood', 0.012, 0.012, 0.1, at(0, 0.16, 0).premultiply(apple), 6)
  // Chair.
  st.box('red', 0.8, 0.1, 0.72, at(0.15, 0.72, -1.05).premultiply(T), 0.04)
  st.box('red', 0.8, 0.95, 0.09, at(0.15, 1.32, -1.4).premultiply(T), 0.04)
  for (const x of [-0.2, 0.5]) for (const z of [-0.75, -1.35]) st.cyl('chrome', 0.03, 0.03, 0.72, at(x, 0.36, z).premultiply(T), 8)
  cls.add(st.build(k.m))
  const globe = O.make(k.m, O.globe, k.q)
  globe.scale.setScalar(0.42)
  globe.position.set(2.6, 1.62, -17.1)
  cls.add(globe)
  await k.rest()
  // Student desks.
  const d = new Thing(k.q)
  d.box('wood', 1.55, 0.08, 0.78, at(0, 0.92, 0), 0.025)
  d.box('ink', 1.4, 0.05, 0.62, at(0, 0.66, 0), 0.02)
  for (const x of [-0.66, 0.66]) for (const z of [-0.3, 0.3]) d.cyl('chrome', 0.028, 0.028, 0.9, at(x, 0.45, z), 8)
  d.box('wood', 1.3, 0.07, 0.45, at(0, 0.54, 0.95), 0.025)
  d.box('wood', 1.3, 0.4, 0.06, at(0, 0.98, 1.2), 0.025)
  for (const x of [-0.52, 0.52]) for (const z of [0.78, 1.16]) d.cyl('chrome', 0.024, 0.024, 0.54, at(x, 0.27, z), 8)
  d.box('blue', 0.4, 0.06, 0.52, at(-0.36, 0.99, 0, 0, 0.2), 0.012)
  d.box('white', 0.42, 0.02, 0.54, at(0.32, 0.97, 0.02, 0, -0.12), 0.005)
  d.cyl('gold', 0.014, 0.014, 0.3, at(0.32, 0.995, 0.02, Math.PI / 2, 0, 0.5), 6)
  const spots: [number, number][] = []
  for (const z of [-6.3, -9.2, -12.1]) for (const x of [-4.4, -1.75, 0.9, 3.55]) spots.push([x, z])
  const proto = d.build(k.m)
  for (const c of proto.children as THREE.Mesh[]) {
    const im = new THREE.InstancedMesh(c.geometry, c.material, spots.length)
    spots.forEach(([x, z], i) => im.setMatrixAt(i, at(x, 0, z, 0, Math.sin(i * 4.1) * 0.05)))
    im.frustumCulled = false
    cls.add(im)
  }
  await k.rest()
  // Windows with evening light.
  const win = neon('#ffb060', 1.5)
  const beamMat = shaft('#ffb765', 0.085, false)
  const wf = new Thing(k.q)
  for (const z of [-7.5, -12, -16.5]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), win)
    p.position.set(-7.4, 3.5, z)
    p.rotation.y = Math.PI / 2
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 2.7), beamMat)
    sh.position.set(-3.4, 2.1, z + 0.2)
    sh.rotation.set(0, 0, -0.42)
    cls.add(p, sh)
    for (const y of [1.8, 3.5, 5.2]) wf.box('ink', 0.12, 0.1, 2.8, at(-7.32, y, z), 0.02)
    for (const x of [-1.35, 0, 1.35]) wf.box('ink', 0.12, 3.5, 0.1, at(-7.32, 3.5, z + x), 0.02)
  }
  const lamps = [-3.2, 0.6, 4.2]
  for (const x of lamps) {
    wf.cyl('ink', 0.015, 0.015, 1.6, at(x, 6.7, -13.5), 6)
    wf.turn('gold', [[0.05, 0.36], [0.16, 0.3], [0.5, 0], [0.47, 0], [0.12, 0.26]], at(x, 5.6, -13.5), 32)
    wf.ball('glowGold', 0.13, at(x, 5.68, -13.5), 14)
    const a = k.m.aura('#ffc268', 2.6, 0.5)
    a.position.set(x, 5.6, -13.4)
    cls.add(a)
  }
  cls.add(wf.build(k.m))
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 6.4, 40, 1, true), shaft('#fff1cf', 0.13))
  cone.position.set(1.8, 3.2, -17.2)
  cone.rotation.x = Math.PI
  cone.scale.y = -1
  cls.add(cone)
  const pool = k.m.aura('#ffd27a', 4.4, 0.2)
  pool.position.set(1.8, 0.9, -17.4)
  cls.add(pool)
  return {
    group,
    from: 3,
    to: 5.85,
    tick(f) {
      const e = smooth(f.door)
      const near = smooth(1 - Math.abs(f.s - 4) * 0.8)
      L.rotation.y = -0.16 - e * 1.62
      R.rotation.y = 0.16 + e * 1.62
      // Grow past the camera as the reader walks through.
      const thru = smooth((f.s - 4.3) / 0.5)
      door.scale.setScalar(1 + thru * 3.4)
      door.position.y = -thru * 7
      door.position.z = thru * 5
      door.visible = f.s < 4.82
      const b = (0.55 + e * 0.6) * (0.3 + near * 0.7)
      ;(glare.material as THREE.ShaderMaterial).uniforms.uO.value = 1 - smooth((f.s - 4.25) / 0.35)
      ;(rays.material as THREE.ShaderMaterial).uniforms.uO.value = b * (1 - thru)
      ;(halo.material as THREE.SpriteMaterial).opacity = b * 0.24 * (1 - thru)
      lamp.at(door, 0, 2.4, 3.2, '#ffb25a', 5 * b * (1 - thru))
      cls.visible = f.s > 4.12
      globe.rotation.y = f.t * 0.4
      if (cls.visible) lamp.at(cls, 1.4, 4.6, -14.6, '#ffcf8a', (3.4 + Math.sin(f.t * 1.7) * 0.15) * (0.2 + 0.8 * thru))
    },
  }
}

/* --------------------------------------------------------------- process */

export async function process(k: Kit): Promise<Chapter> {
  const group = new THREE.Group()
  group.position.z = Z.path
  const curve = new THREE.CatmullRomCurve3(STOPS.map(([x, y, z]) => new THREE.Vector3(x, y - 0.98, z)))
  const mat = beam('#4df0c0', 0.75, 0.4)
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.05, 8), mat))
  const cols = ['#4f86ff', '#4df0c0', '#ffb63a', '#b98bff', '#ff5c9d']
  const pads = (['glowBlue', 'glowMint', 'glowGold', 'glowBlue', 'glowPink'] as const).map((c) => O.make(k.m, O.pad(c), k.q))
  await k.rest()
  const stops: { g: THREE.Group; cone: THREE.Mesh; on: number; p: THREE.Vector3 }[] = []
  for (const [i, mk] of [O.school, O.board, O.letter, O.tick, O.cap].entries()) {
    const g = O.make(k.m, mk, k.q)
    mirror(k.m, g)
    const [x, y, z] = STOPS[i]
    pads[i].position.set(x, y - 0.95, z)
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.96, 3.2, 36, 1, true), shaft(cols[i], 0.6))
    cone.position.set(x, y + 0.6, z)
    const glow = k.m.aura(cols[i], 9, 0.3)
    glow.position.set(x, y + 0.4, z - 3.4)
    group.add(g, pads[i], cone, glow)
    stops.push({ g, cone, on: 0, p: new THREE.Vector3(x, y, z) })
    await k.rest()
  }
  const few = k.q < 1
  const arch = neonRing(5.2, '#4df0c0', '#4f86ff', { few, floor: FLOORS.process - 1.7, r: 0.045, k: 0.7 })
  arch.group.position.set(0, 1.7, -8)
  group.add(arch.group)
  group.add(beads(k.m, few ? 44 : 100, few, (_, r) => [(r() - 0.5) * 27, FLOORS.process + 0.35 + r() * 5.4, -1.8 - r() * 6, 0.035 + r() ** 3 * 0.18]))
  return {
    group,
    from: 5.1,
    to: 6.85,
    tick(f) {
      mat.uniforms.uT.value = f.t
      // The arch walks along with the reader.
      arch.group.position.x = -9 + f.walk * 4.5
      mat.uniforms.uTo.value = 0.02 + (f.walk / 4) * 0.98
      stops.forEach((s, i) => {
        s.on = damp(s.on, f.walk > i - 0.45 ? 1 : 0, 6, f.dt)
        const here = smooth(1 - Math.abs(f.walk - i) * 1.4)
        s.g.position.set(s.p.x, s.p.y + 0.12 + here * 0.18 + Math.sin(f.t * 1.2 + i) * 0.05, s.p.z)
        s.g.rotation.y = Math.sin(f.t * 0.6 + i) * 0.35 + (1 - s.on) * -2.6 + here * f.px * 0.5 + f.pulse * 3 * here
        s.g.scale.setScalar(0.5 + s.on * 0.36 + here * 0.2)
        ;(s.cone.material as THREE.ShaderMaterial).uniforms.uO.value = 0.08 + s.on * 0.2 + here * 0.5
        pads[i].scale.setScalar(0.7 + s.on * 0.2 + here * 0.16)
      })
    },
  }
}

/* ----------------------------------------------- register, about, contact */

export async function desk(k: Kit): Promise<Chapter> {
  const group = new THREE.Group()
  group.position.z = Z.form
  const cast: [O.Maker, V3, number][] = [
    [O.letter, [-5, 2.7, -2], 0.8],
    [O.pencil, [6.2, 2.3, -1], 1],
    [O.cap, [6, -2.3, 0], 0.8],
    [O.school, [-5.6, -2.7, 0], 0.85],
  ]
  const things = cast.map(([mk, p, s], i) => {
    const g = O.make(k.m, mk, k.q)
    g.position.set(...p)
    g.scale.setScalar(s)
    mirror(k.m, g)
    group.add(g)
    return { g, p, i }
  })
  const few = k.q < 1
  const hoop = neonRing(5.4, '#ffae2e', '#4f86ff', { few, floor: FLOORS.register, r: 0.045, k: 0.6 })
  hoop.group.position.z = -5
  group.add(hoop.group)
  group.add(beads(k.m, few ? 34 : 80, few, (_, r) => [(r() - 0.5) * 19, FLOORS.register + 0.5 + r() * 8, -4.5 + r() * 5, 0.05 + r() ** 3 * 0.2]))
  const a = k.m.aura('#3b5bff', 22, 0.34)
  a.position.set(0, -1, -8)
  group.add(a)
  return {
    group,
    from: 6.2,
    to: 7.85,
    tick(f) {
      for (const { g, p, i } of things) {
        g.position.y = p[1] + Math.sin(f.t * 0.9 + i * 2) * 0.16
        g.rotation.set(Math.sin(f.t * 0.6 + i) * 0.2, f.t * 0.3 + i + f.px * 0.4, Math.sin(f.t * 0.5 + i * 3) * 0.18 + (i === 1 ? 0.5 : 0))
      }
    },
  }
}

export async function world(k: Kit): Promise<Chapter> {
  const group = new THREE.Group()
  group.position.z = Z.globe
  const spin = new THREE.Group()
  group.add(spin)
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(3.18, 64, 44),
    new THREE.ShaderMaterial({
      uniforms: { uA: { value: new THREE.Color('#4fe3ff') } },
      vertexShader: 'varying vec3 vN, vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec3 vN, vV; uniform vec3 uA; void main(){ float f = pow(1. - max(0., dot(normalize(vN), normalize(vV))), 2.6); gl_FragColor = vec4(vec3(.004,.02,.05) + uA * f * .95, 1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  spin.add(ball)
  const pt = (lat: number, lon: number, r = 3.3) => new THREE.Vector3(Math.cos(lat) * Math.sin(lon) * r, Math.sin(lat) * r, Math.cos(lat) * Math.cos(lon) * r)
  const nodes = [[0.5, 0], [-0.25, 0.8], [0.15, 1.75], [0.75, 2.5], [-0.45, 3.1], [0.3, 4], [-0.2, 4.8], [0.6, 5.5]].map(([a, b]) => pt(a, b))
  const links = [[0, 1], [1, 2], [2, 3], [3, 5], [4, 5], [5, 6], [6, 7], [7, 0], [1, 4], [6, 0]]
  const mats = links.map(([a, b], i) => {
    const mid = nodes[a].clone().add(nodes[b]).normalize().multiplyScalar(3.4 + nodes[a].distanceTo(nodes[b]) * 0.34)
    const m = beam(i % 2 ? '#ffc24d' : '#4fe3ff', 0.4, 0.4)
    spin.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(nodes[a], mid, nodes[b]), 44, 0.02, 6), m))
    return m
  })
  await k.rest()
  const icons = nodes.map((p, i) => {
    const g = O.make(k.m, i % 2 ? O.cap : O.school, k.q * 0.7)
    g.scale.setScalar(0.34)
    g.position.copy(p).multiplyScalar(1.1)
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize())
    spin.add(g)
    return g
  })
  const few = k.q < 1
  const hoop = neonRing(4.7, '#ffae2e', '#4fe3ff', { few, floor: FLOORS.about, r: 0.04, k: 0.8 })
  hoop.group.position.z = -3.6
  const small = neonRing(1.95, '#37e08a', '#ffc24d', { few, r: 0.022, k: 0.9 })
  small.group.position.set(15.1, 0.1, 5.2)
  group.add(hoop.group, small.group)
  group.add(
    beads(k.m, few ? 40 : 90, few, (i, r) => {
      const a = r() * 6.283
      if (i % 3 === 0) return [15 + Math.cos(a) * (1.5 + r() * 1.7), 0.1 + Math.sin(a) * (1.3 + r()), 5.6 + r() * 1.4, 0.02 + r() ** 3 * 0.08]
      const d = 4 + r() * 2.4
      return [Math.cos(a) * d, Math.sin(a) * d * 0.86, -2.4 + r() * 3, 0.04 + r() ** 3 * 0.17]
    }),
  )
  const a = k.m.aura('#1fb7ff', 17, 0.34)
  a.position.set(0, 0, -4)
  group.add(a)

  // A phone with the chat to Vineela: messages pop out of the screen, one after the other.
  await k.rest()
  const phone = O.make(k.m, O.handset, k.q)
  phone.position.set(15, 0.1, 7)
  const b = k.m.aura('#1fd07a', 8, 0.5)
  b.position.set(15, 0.1, 4.4)
  group.add(phone, b)
  const chat: { g: THREE.Group; on: number; off: number; x: number; y: number; z: number }[] = []
  const say = (mk: O.Maker, on: number, off: number, x: number, y: number, z: number) => {
    const g = O.make(k.m, mk, k.q)
    phone.add(g)
    chat.push({ g, on, off, x, y, z })
  }
  say(O.bubble(true, 1.5, [1.1, 0.7]), 0.5, 8.4, 0.42, 0.56, 0.42)
  await k.rest()
  say(O.bubble(false, 0.8, []), 1.7, 3.1, -0.62, -0.02, 0.5)
  say(O.bubble(false, 1.62, [1.2, 1.0, 0.6]), 3.2, 8.6, -0.46, -0.1, 0.6)
  say(O.bubble(true, 1.1, [0.7]), 5, 8.8, 0.56, -0.72, 0.74)
  await k.rest()
  const dots = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), k.m.of('blue'))
    m.position.set((i - 1) * 0.18, 0, 0.09)
    chat[1].g.add(m)
    return m
  })
  const orbit = [O.pencil, O.cap, O.glyph('A', 'gold')].map((mk) => {
    const g = O.make(k.m, mk, k.q)
    group.add(g)
    return g
  })
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3, 0.4), new THREE.MeshBasicMaterial({ visible: false }))
  hit.userData.id = 'chat'
  phone.add(hit)
  let swing = 0
  let talk = 0
  return {
    group,
    from: 7.1,
    to: 9.7,
    hot: [hit],
    tick(f) {
      spin.rotation.y += f.dt * 0.1 + f.drag
      spin.visible = f.s < 9.6
      mats.forEach((m, i) => (m.uniforms.uT.value = f.t + i * 0.37))
      icons.forEach((g, i) => g.rotateY(f.dt * (i % 2 ? 0.6 : -0.6)))
      const near = smooth((f.s - 8.35) / 0.5)
      phone.position.y = 0.1 + Math.sin(f.t * 1.1) * 0.07
      phone.rotation.set(-0.06 - f.py * 0.25 + Math.sin(f.t * 0.7) * 0.04, -0.34 + f.px * 0.45 + Math.sin(f.t * 0.5) * 0.12 + (1 - near) * 3.4 + swing, Math.sin(f.t * 0.8) * 0.03)
      swing = (swing + f.drag) * Math.exp(-f.dt * 1.4)
      talk = near > 0.4 ? (talk + f.dt) % 9.6 : 0
      for (const { g, on, off, x, y, z } of chat) {
        const e = back((talk - on) * 2.6) * (1 - smooth((talk - off) * 2.4))
        g.visible = e > 0.001
        g.scale.setScalar(Math.max(0.0001, e))
        g.position.set(x, y + Math.sin(f.t * 1.2 + on) * 0.025, 0.12 + (z - 0.12) * e)
      }
      dots.forEach((d, i) => (d.position.y = Math.max(0, Math.sin(f.t * 7 - i * 0.8)) * 0.08))
      orbit.forEach((g, i) => {
        const w = f.t * 0.45 + (i * Math.PI * 2) / 3
        g.position.set(15 + Math.cos(w) * 1.95, 0.1 + Math.sin(w * 1.3 + i * 2) * 1.05, 5.9 + Math.sin(w) * 0.6)
        g.rotation.set(0.2, f.t * 0.6 + i, 0.3)
        g.scale.setScalar(0.32)
      })
    },
  }
}

/** The name in chalk, under the golden V. */
export async function end(k: Kit): Promise<Chapter> {
  const group = new THREE.Group()
  group.position.set(0, 3.45, Z.end)
  const v = O.make(k.m, O.mark, k.q)
  v.scale.setScalar(1.45)
  const few = k.q < 1
  const hoop = neonRing(2.45, '#ffae2e', '#4f86ff', { few, r: 0.034 })
  hoop.group.position.z = -1.4
  group.add(hoop.group)
  group.add(beads(k.m, few ? 28 : 64, few, (_, r) => {
    const a = r() * 6.283
    const d = 2 + r() * 3.4
    return [Math.cos(a) * d * 1.3, Math.sin(a) * d * 0.62, -2 + r() * 2.4, 0.03 + r() ** 3 * 0.12]
  }))
  const rings = [1.95, 2.3].map((r, i) => new THREE.Mesh(new THREE.TorusGeometry(r, 0.016 - i * 0.004, 6, k.q < 1 ? 72 : 120), k.m.of(i === 1 ? 'glowBlue' : 'glowGold')))
  const glow = k.m.aura('#ffb63a', 9, 0.42)
  glow.position.z = -1.5
  group.add(glow, v, ...rings)
  return {
    group,
    from: 9.05,
    to: 11,
    tick(f) {
      const e = back((f.s - 9.35) * 1.7)
      v.rotation.set(0.06 - f.py * 0.25, (v.rotation.y + f.dt * f.pulse * 9 + f.drag) * Math.exp(-f.dt * 0.7) + Math.cos(f.t * 0.6) * 0.42 * (1 - Math.exp(-f.dt * 0.7)), 0)
      v.scale.setScalar(Math.max(0.0001, 1.45 * e))
      hoop.set(clamp(e) * (0.92 + 0.08 * Math.sin(f.t * 1.7)) + f.pulse * 0.3)
      rings.forEach((r, i) => {
        r.rotation.set(1.25 + i * 0.3 + Math.sin(f.t * 0.4 + i) * 0.16, f.t * (0.2 + i * 0.1) * (i % 2 ? -1 : 1), 0)
        r.scale.setScalar(Math.max(0.0001, e * (0.86 + f.pulse * 0.2)))
      })
    },
  }
}
