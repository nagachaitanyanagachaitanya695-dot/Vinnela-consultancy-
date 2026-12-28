import * as THREE from 'three'
import { STATES, type P2 } from './data/south-india'
import { MAP, MAP_KEYS, mapPoint } from './dust'
import { Thing, at, gloss, light, neon, type Matter } from './matter'
import * as O from './objects'
import { BOOK, STOPS, Z, type V3 } from './views'

/** What every chapter can read on each frame. */
export interface Frame {
  t: number
  dt: number
  s: number
  /** 0 while loading, 1 once the book is open. */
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

function pageArt(k: Kit, left: boolean) {
  return canvas(640, 860, (g) => {
    const bg = g.createLinearGradient(0, 0, 640, 0)
    bg.addColorStop(left ? 1 : 0, '#c9b48a')
    bg.addColorStop(left ? 0.86 : 0.14, '#f1e5c9')
    bg.addColorStop(left ? 0 : 1, '#fbf4e2')
    g.fillStyle = bg
    g.fillRect(0, 0, 640, 860)
    g.fillStyle = '#1b2a6b'
    g.strokeStyle = '#1b2a6b'
    g.lineWidth = 5
    g.lineCap = 'round'
    const line = (x: number, y: number, w: number) => g.fillRect(x, y, w, 7)
    if (left) {
      g.font = `800 250px ${k.latin}`
      g.fillText('Aa', 70, 290)
      g.font = `700 150px ${k.script}`
      g.fillStyle = '#c92a57'
      g.fillText('అ ఆ', 350, 280)
      g.fillStyle = 'rgba(27,42,107,.55)'
      for (let i = 0; i < 13; i++) line(72, 372 + i * 32, i % 5 === 4 ? 250 : 470 - ((i * 37) % 60))
    } else {
      g.beginPath()
      g.arc(210, 235, 120, 0, 7)
      g.moveTo(90, 235)
      g.lineTo(330, 235)
      g.lineTo(255, 124)
      g.closePath()
      g.stroke()
      g.font = `700 60px ${k.latin}`
      g.fillText('a² + b² = c²', 370, 190)
      g.fillStyle = '#c92a57'
      g.fillText('E = mc²', 370, 280)
      g.fillStyle = 'rgba(27,42,107,.55)'
      for (let i = 0; i < 7; i++) line(80, 420 + i * 32, i === 6 ? 220 : 480 - ((i * 53) % 70))
      g.beginPath()
      g.strokeStyle = '#c92a57'
      for (let x = 0; x <= 460; x += 6) g.lineTo(80 + x, 735 - Math.sin(x / 38) * 52)
      g.stroke()
      g.strokeStyle = 'rgba(27,42,107,.6)'
      g.lineWidth = 3
      g.strokeRect(80, 665, 470, 140)
    }
  })
}

const PW = 2.2
const PD = 3.05
const hump = (v: number) => {
  const x = Math.max(0, Math.min(PW, v))
  return 0.32 * (1 - Math.exp(-x / 0.13)) * (1 - 0.42 * Math.pow(x / PW, 1.6))
}

export async function hero(k: Kit): Promise<Chapter> {
  const group = new THREE.Group()
  const root = new THREE.Group()
  root.position.set(...BOOK)
  root.rotation.set(0.34, -0.2, 0.03)
  group.add(root)
  const art = [pageArt(k, true), pageArt(k, false)]
  await k.rest()
  const sheet = (map: THREE.Texture) => gloss({ map, color: '#b7ab93', rough: 0.85, env: 0.22, two: true, lit: 0.75 })
  const paper = art.map((map) => sheet(map))
  const flipped = art[0].clone()
  flipped.wrapS = THREE.RepeatWrapping
  flipped.repeat.x = -1
  flipped.offset.x = 1
  const under = sheet(flipped)
  for (const m of [...paper, under]) m.side = THREE.FrontSide
  const edge = gloss({ color: '#8f8161', rough: 0.9, env: 0.25, two: true })
  const half = (side: 1 | -1) => {
    const g = new THREE.Group()
    const t = new Thing(k.q)
    t.box('blue', PW + 0.2, 0.09, PD + 0.28, at((side * (PW + 0.2)) / 2, -0.05, 0), 0.04)
    for (const z of [-1, 1]) t.box('gold', 0.42, 0.115, 0.42, at(side * (PW + 0.02), -0.05, z * (PD / 2 - 0.04)), 0.03)
    t.box('gold', PW + 0.06, 0.012, 0.02, at((side * PW) / 2, 0.0, PD / 2 + 0.09), 0.004)
    g.add(t.build(k.m))
    const pts: [number, number][] = [[0, 0]]
    for (let i = 0; i <= 20; i++) pts.push([(i / 20) * PW, hump((i / 20) * PW)])
    pts.push([PW, 0])
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * side, y)))
    const block = new THREE.ExtrudeGeometry(sh, { depth: PD, bevelEnabled: false })
    block.translate(0, 0, -PD / 2)
    g.add(new THREE.Mesh(block, edge))
    const top = new THREE.PlaneGeometry(PW, PD, 24, 1)
    const p = top.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + PW / 2
      p.setXYZ(i, side === 1 ? x : x - PW, hump(side === 1 ? x : PW - x) + 0.006, -p.getY(i))
    }
    top.computeVertexNormals()
    g.add(new THREE.Mesh(top, paper[side === 1 ? 1 : 0]))
    root.add(g)
    return g
  }
  half(1)
  await k.rest()
  const left = half(-1)
  await k.rest()

  // Pages that keep turning by themselves.
  const N = 22
  const leaves = Array.from({ length: k.q < 1 ? 3 : 5 }, () => {
    const g = new THREE.PlaneGeometry(PW, PD, N, 1)
    const m = new THREE.Mesh(g, paper[1])
    // The back of the leaf shares its points, wound the other way.
    const g2 = new THREE.BufferGeometry()
    g2.attributes = g.attributes
    g2.setIndex([...(g.index!.array as Uint16Array)].reverse())
    const b = new THREE.Mesh(g2, under)
    m.frustumCulled = b.frustumCulled = false
    m.add(b)
    root.add(m)
    return m
  })
  const turnLeaf = (m: THREE.Mesh, th: number) => {
    const p = (m.geometry as THREE.PlaneGeometry).attributes.position
    const sn = Math.sin(th)
    let x = 0
    let y = 0
    for (let i = 0; i <= N; i++) {
      const a = th - 0.95 * sn * (i / N) + 0.3 * sn * Math.sin((i / N) * 5)
      if (i) {
        x += (Math.cos(a) * PW) / N
        y += (Math.sin(a) * PW) / N
      }
      const h = y + hump(Math.min(PW, Math.abs(x))) * (1 - sn * 0.6) + 0.014
      p.setXYZ(i, x, h, -PD / 2)
      p.setXYZ(i + N + 1, x, h, PD / 2)
    }
    p.needsUpdate = true
    m.geometry.computeVertexNormals()
  }

  const column = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 0.34, 6.6, 40, 1, true), shaft('#ffb63a', 0.2))
  column.position.y = 3.4
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.1, 5.4, 32, 1, true), shaft('#fff0c4', 0.75))
  core.position.y = 2.85
  root.add(column, core)
  const seam = k.m.aura('#ffc05a', 4.2, 0.5)
  seam.position.set(0, 0.5, 0)
  const far = k.m.aura('#2f59ff', 17, 0.5)
  far.position.set(3.4, 2, -7)
  const far2 = k.m.aura('#8a3bff', 13, 0.28)
  far2.position.set(-7, -1, -8)
  root.add(seam)
  group.add(far, far2)

  // The things that rise out of the book.
  const cast: [O.Maker, number, number, number, number][] = [
    [O.glyph('A', 'gold'), 2.75, 0, 2.2, 0.68],
    [O.globe, 2.6, 0.86, 1.0, 0.66],
    [O.glyph('te', 'pink'), 2.8, 1.72, 2.75, 0.62],
    [O.atom, 2.7, 2.6, 1.35, 0.7],
    [O.glyph('pi', 'chrome'), 2.65, 3.45, 2.5, 0.58],
    [O.flask, 2.75, 4.3, 1.15, 0.62],
    [O.pencil, 2.6, 5.2, 2.9, 0.68],
    [O.glyph('hi', 'sky'), 3.3, 5.75, 3.6, 0.55],
  ]
  const actors: { g: THREE.Group; r: number; a: number; y: number; z: number; i: number }[] = []
  for (const [i, [mk, r, a, y, z]] of cast.entries()) {
    const g = O.make(k.m, mk, k.q)
    group.add(g)
    actors.push({ g, r, a, y, z, i })
    await k.rest()
  }
  const cap = O.make(k.m, O.cap, k.q)
  group.add(cap)
  const c = new THREE.Vector3(...BOOK)
  let spin = 0
  const hit = new THREE.Mesh(new THREE.BoxGeometry(5, 1.4, 3.6), new THREE.MeshBasicMaterial({ visible: false }))
  hit.position.y = 0.4
  hit.userData.id = 'book'
  root.add(hit)
  return {
    group,
    from: -1,
    to: 1.85,
    hot: [hit],
    tick(f) {
      const o = smooth(f.open * 1.5)
      const rise = f.open
      left.rotation.z = -Math.PI * (1 - o)
      left.position.y = 0.6 * (1 - o)
      root.position.y = BOOK[1] + Math.sin(f.t * 0.7) * 0.05
      root.rotation.y = -0.2 + f.px * 0.09
      root.rotation.x = 0.34 - f.py * 0.05
      const glow = o * (0.92 + 0.08 * Math.sin(f.t * 2.3)) + f.pulse * 0.6
      ;(column.material as THREE.ShaderMaterial).uniforms.uO.value = 0.15 * glow
      ;(core.material as THREE.ShaderMaterial).uniforms.uO.value = 0.22 * glow
      ;(seam.material as THREE.SpriteMaterial).opacity = 0.34 * glow
      lamp.at(root, 0, 1.4, 0.2, '#ffc15a', 2.6 * glow)
      leaves.forEach((m, i) => {
        const p = (f.t * 0.16 + i / leaves.length) % 1
        m.visible = o > 0.96
        if (m.visible) turnLeaf(m, smooth(p * 1.5) * Math.PI * 0.985 + 0.01)
      })
      spin += f.dt * (0.2 + f.pulse * 3.2) + f.drag
      for (const { g, r, a, y, z, i } of actors) {
        const e = back((rise - 0.25 - i * 0.05) * 1.9)
        const w = a + spin
        const rr = r * (0.2 + 0.8 * e)
        g.position.set(c.x + Math.cos(w) * rr, c.y + 0.4 + (y + Math.sin(f.t * 0.9 + i * 1.7) * 0.16) * e, c.z + Math.sin(w) * rr * 0.72)
        g.rotation.set(Math.sin(f.t * 0.5 + i) * 0.22, Math.sin(f.t * 0.45 + i * 2.1) * 0.7 + f.px * 0.3, Math.sin(f.t * 0.6 + i * 1.3) * 0.16)
        g.scale.setScalar(Math.max(0.0001, z * e))
      }
      const e = back((rise - 0.35) * 1.7)
      cap.position.set(c.x, c.y + 0.5 + (3.05 + Math.sin(f.t * 1.1) * 0.12) * e, c.z)
      cap.rotation.set(0.3 + Math.sin(f.t * 0.8) * 0.08 - f.py * 0.12, f.t * 0.35 + f.pulse * 2 + f.px * 0.3, Math.sin(f.t * 0.7) * 0.1)
      cap.scale.setScalar(Math.max(0.0001, 1.02 * e))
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
    const cap = gloss({ color: '#0d1a3f', metal: 0.5, rough: 0.34, env: 0.8 })
    const rim = neon(col, 0.9)
    const m = new THREE.Mesh(g, [cap, rim])
    m.userData.id = i
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...mapPoint(p, H + 0.035)))), neon(col, 1))
    m.add(line)
    group.add(m)
    return { m, cap, rim, col, up: 0 }
  })
  const under = k.m.aura('#1f7bff', 24, 0.42)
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
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 56), neon('#ffc24d', 1, { add: true }))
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
  const things: { g: THREE.Group; hit: THREE.Mesh; big: number }[] = []
  for (const [i, mk] of O.SUBJECT_OBJECTS.entries()) {
    const g = O.make(k.m, mk, k.q)
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.05, 8, 6), new THREE.MeshBasicMaterial({ visible: false }))
    hit.userData.id = i
    g.add(hit)
    group.add(g)
    things.push({ g, hit, big: 0 })
    await k.rest()
  }
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.9, 3.4, 40, 1, true), shaft('#b98bff', 0.55))
  cone.position.set(0, 0.35, RING)
  const glow = k.m.aura('#7a3bff', 20, 0.62)
  glow.position.set(0, 1.5, -6)
  const glow2 = k.m.aura('#ff3d8b', 12, 0.34)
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
        g.visible = Math.abs(d) < (k.q < 1 ? 3.2 : 6.5)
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
  door.add(fr.build(k.m))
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
    fragmentShader: `varying vec2 vU; uniform float uO; void main(){ float w = mix(.17, .5, 1.-vU.y); float a = smoothstep(w, w*.45, abs(vU.x-.5)) * pow(vU.y, 1.3); gl_FragColor = vec4(vec3(1.,.62,.24) * a * uO, 1.);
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
      ;(halo.material as THREE.SpriteMaterial).opacity = b * 0.62 * (1 - thru)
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
  return {
    group,
    from: 5.1,
    to: 6.85,
    tick(f) {
      mat.uniforms.uT.value = f.t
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
    [O.school, [-5.6, -2.9, 0], 0.85],
  ]
  const things = cast.map(([mk, p, s], i) => {
    const g = O.make(k.m, mk, k.q)
    g.position.set(...p)
    g.scale.setScalar(s)
    group.add(g)
    return { g, p, i }
  })
  const a = k.m.aura('#3b5bff', 22, 0.55)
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
  const a = k.m.aura('#1fb7ff', 17, 0.5)
  a.position.set(0, 0, -4)
  group.add(a)

  // The letter to Vineela.
  await k.rest()
  const mail = O.make(k.m, O.envelope, k.q)
  mail.position.set(15, 0.1, 7)
  const b = k.m.aura('#ff8a3d', 9, 0.6)
  b.position.set(15, 0.1, 4.4)
  const orbit = [O.pencil, O.glyph('A', 'gold'), O.tick].map((mk) => {
    const g = O.make(k.m, mk, k.q)
    group.add(g)
    return g
  })
  group.add(mail, b)
  const hit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 0.5), new THREE.MeshBasicMaterial({ visible: false }))
  hit.userData.id = 'mail'
  mail.add(hit)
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
      mail.position.y = 0.1 + Math.sin(f.t * 1.1) * 0.1
      mail.rotation.set(-0.08 - f.py * 0.3 + Math.sin(f.t * 0.7) * 0.05, -0.32 + f.px * 0.5 + Math.sin(f.t * 0.5) * 0.1 + f.pulse * 2, Math.sin(f.t * 0.8) * 0.05)
      orbit.forEach((g, i) => {
        const w = f.t * 0.45 + (i * Math.PI * 2) / 3
        g.position.set(15 + Math.cos(w) * 1.9, 0.2 + Math.sin(w * 1.3 + i) * 0.7, 7 + Math.sin(w) * 1.5)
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
  const rings = [1.95, 2.3, 2.6].map((r, i) => new THREE.Mesh(new THREE.TorusGeometry(r, 0.016 - i * 0.004, 6, k.q < 1 ? 72 : 120), k.m.of(i === 1 ? 'glowBlue' : 'glowGold')))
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
      rings.forEach((r, i) => {
        r.rotation.set(1.25 + i * 0.3 + Math.sin(f.t * 0.4 + i) * 0.16, f.t * (0.2 + i * 0.1) * (i % 2 ? -1 : 1), 0)
        r.scale.setScalar(Math.max(0.0001, e * (0.86 + f.pulse * 0.2)))
      })
    },
  }
}
