import * as THREE from 'three'
import { STATES, type P2 } from './data/south-india'
import { CORE, STOPS, Z } from './views'

const PI2 = Math.PI * 2
/** World scale of the map. */
export const MAP = 1.95
export const mapPoint = ([x, y]: P2, h = 0): [number, number, number] => [(x - 3.25) * MAP, h, -y * MAP]
export const MAP_KEYS = ['tg', 'ap', 'ka', 'tn', 'kl'] as const

const vert = /* glsl */ `
attribute vec3 p1, p2, p3, p4, p5, p6, p7, p8, p9;
attribute vec4 rnd;
attribute float reg;
uniform float uD, uT, uPx, uReg, uPulse, uRoom, uFar, uSweep, uKeep, uMuch;
uniform vec3 uA, uB, uCore, uZ1, uPtr;
uniform vec4 uWave;
varying vec3 vC;
varying float vA;
const float PI = 3.14159265;
float w(float d, float k) { return max(0., 1. - abs(d - k)); }
void main() {
  float i = floor(uD);
  float f = uD - i;
  float t0 = rnd.x * .42;
  float e = smoothstep(t0, t0 + .58, f);
  float d = i + e;

  // Shapes that keep moving are stored as polar values and unrolled here.
  // Around the machine: arms that wind inwards on a tilted plate, and a thin jet along its axis.
  float u = fract(p2.x + uT * .04 * (.6 + rnd.y));
  float jet = step(rnd.z, .07);
  float r = mix(mix(6.6, 3.15, pow(u, .7)) * (1. + p2.z * .16), .1 + .5 * abs(u * 2. - 1.), jet);
  float an = p2.y + u * 5.2 + uT * .22;
  vec3 core = vec3(cos(an) * r, mix(p2.z * (.16 + r * .1), (u * 2. - 1.) * 3.4, jet), sin(an) * r);
  core = vec3(core.x * .967 + core.y * .255, core.y * .967 - core.x * .255, core.z);
  core = uCore + vec3(core.x, core.y * .943 - core.z * .333, core.y * .333 + core.z * .943);
  float a4 = p4.x + uT * (.5 / p4.y);
  vec3 ring = vec3(cos(a4) * p4.y, p4.z, sin(a4) * p4.y + uZ1.x);
  float a7 = p7.x + uT * (.7 / (p7.y + .6));
  vec3 disc = vec3(cos(a7) * p7.y, p7.z, sin(a7) * p7.y + uZ1.y);
  float a8 = uT * .1;
  vec3 g = vec3(p8.x * cos(a8) + p8.z * sin(a8), p8.y, -p8.x * sin(a8) + p8.z * cos(a8) + uZ1.z);

  // A spiral galaxy of chalk, seen from above and to the side.
  float gr = position.y;
  float ga = position.x + log(gr + .7) * 2.3 - uT * (1.5 / (gr * .45 + .8));
  vec3 gal = vec3(cos(ga) * gr, position.z, sin(ga) * gr);
  gal = vec3(gal.x * .96 - gal.y * .28, gal.x * .28 + gal.y * .96, gal.z);
  gal = vec3(gal.x, gal.y * .5 - gal.z * .866, gal.y * .866 + gal.z * .5) + vec3(0., 1.4, 0.);

  vec3 p = gal * w(d, 0.) + p1 * w(d, 1.) + core * w(d, 2.) + p3 * w(d, 3.) + ring * w(d, 4.) + p5 * w(d, 5.) + p6 * w(d, 6.) + disc * w(d, 7.) + g * w(d, 8.) + p9 * w(d, 9.);
  float m = sin(e * PI);
  vec3 wild = vec3(sin(rnd.y * 41. + uT * .5 + p.y * .4), cos(rnd.z * 37. + uT * .45 + p.x * .4), sin(rnd.w * 31. + uT * .55));
  p += m * wild * (i < .5 ? .9 : 2.6);
  if (uD < 2.) {
    // Into a knot and out again as the name; then a whirl that settles around the machine.
    vec2 c = p.xy - vec2(0., 1.4);
    float sw = i < .5 ? m * 2.6 : m * 5.2 / (length(c) * .35 + 1.);
    c = mat2(cos(sw), sin(sw), -sin(sw), cos(sw)) * c * (i < .5 ? 1. - m * .62 : 1. + m * .5);
    p.xy = c + vec2(0., 1.4);
    if (i > .5) p.z += m * (rnd.y * 9. - 2.);
  }
  p += .045 * vec3(sin(uT * .8 + rnd.y * 20.), cos(uT * .7 + rnd.z * 20.), sin(uT * .9 + rnd.w * 20.));

  float onMap = w(d, 3.);
  float lit = onMap * step(abs(reg - uReg), .5);
  p.y += lit * (.35 + .25 * sin(uT * 2. + p.x * 3. + p.z * 2.));

  // The dust parts around the pointer, and a tap sends a ripple through it.
  vec3 away = p - uPtr;
  float near = length(away);
  p += away / max(near, .05) * smoothstep(1.9, 0., near) * .85;
  vec3 out3 = p - uWave.xyz;
  float dist = length(out3);
  float ring3 = exp(-pow(dist - uWave.w * 9., 2.) * .9) * exp(-uWave.w * 1.5);
  p += out3 / max(dist, .05) * ring3 * 1.5;

  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vC = mix(uA, uB, smoothstep(.25, .75, rnd.y));
  vC = mix(vC, vec3(1.), step(.93, rnd.z) * .8);
  vC = mix(vC, vec3(1., .74, .26) * 1.5, lit);
  vC += ring3 * .7;
  if (uD < 2.) {
    // The heart of the galaxy is white hot, its arms cool to blue; the name warms to gold.
    float g0 = w(d, 0.);
    vC = mix(vC, mix(vec3(1.5, 1.25, .85), mix(uA, uB, smoothstep(1.2, 5.5, gr)), smoothstep(.2, 2., gr)), g0);
    float w1 = w(d, 1.);
    vC = mix(vC, mix(uA, vec3(1.), smoothstep(-1., 3.4, p.y + rnd.y)), w1 * .85);
    vC *= 1. + (g0 + w1) * .7;
    vC += w1 * exp(-pow((p.x + p.y * .5 - uSweep) * .8, 2.)) * vec3(1.6, 1.5, 1.3);
  }
  float tw = .62 + .38 * sin(uT * (1. + rnd.w * 2.) + rnd.x * 40.);
  float flow = mix(1., smoothstep(0., .1, u) * smoothstep(1., .8, u) * .8, w(d, 2.));
  vA = tw * flow * (1. + lit * .8) * smoothstep(uFar + 36., uFar + 8., -mv.z) * smoothstep(uFar * .1, uFar * .42, -mv.z);
  // Finer dust in the classroom, so the board stays readable.
  float indoors = w(d, 5.) * smoothstep(-1., -4., p.z - uRoom);
  vA *= 1. - indoors * .62;
  float size = (1. + rnd.w * rnd.w * 3.4) * (1. - indoors * .45) * (1. + uPulse * .5);
  if (uD < 1.02) size = min(size, 2.6) * 1.35;
  gl_PointSize = clamp(uPx * size / -mv.z, 1., 34.) * step(rnd.x, uKeep) * smoothstep(uMuch + .02, uMuch - .02, rnd.z);
  gl_Position = projectionMatrix * mv;
}`

const frag = /* glsl */ `
varying vec3 vC;
varying float vA;
void main() {
  float d = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .04, d);
  if (a * vA < .01) discard;
  gl_FragColor = vec4(vC * a * vA, 1.);
  #include <colorspace_fragment>
}`

/** Thousands of grains of chalk dust that gather into a new shape for every chapter. */
export class Dust {
  points: THREE.Points
  u = {
    uD: { value: 0 },
    uT: { value: 0 },
    uPx: { value: 30 },
    uReg: { value: -9 },
    uPulse: { value: 0 },
    uRoom: { value: Z.room },
    uFar: { value: 14 },
    uSweep: { value: -20 },
    uKeep: { value: 1 },
    uMuch: { value: 1 },
    uA: { value: new THREE.Color('#fff') },
    uB: { value: new THREE.Color('#ffc24d') },
    uCore: { value: new THREE.Vector3(...CORE) },
    uZ1: { value: new THREE.Vector3(Z.ring, Z.form, Z.globe) },
    uPtr: { value: new THREE.Vector3(0, -99, 0) },
    uWave: { value: new THREE.Vector4(0, 0, 0, 9) },
  }

  private put: (name: string, f: (i: number) => ArrayLike<number>) => void

  /** Starts as the galaxy only, so the first picture needs no waiting. */
  constructor(private n: number) {
    const g = new THREE.BufferGeometry()
    const R = Math.random
    this.put = (name, f) => {
      const a = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) a.set(f(i), i * 3)
      g.setAttribute(name, new THREE.BufferAttribute(a, 3))
    }
    this.put('position', () => {
      const r = 0.15 + R() ** 0.72 * 6.6
      return [((R() * 4) | 0) * (PI2 / 4) + (R() + R() - 1) * (0.62 - r * 0.03) + (R() < 0.12 ? R() * PI2 : 0), r, (R() + R() + R() - 1.5) * (0.75 * Math.exp(-r * 0.7) + 0.09)]
    })
    for (let i = 1; i < 10; i++) g.setAttribute(`p${i}`, new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('rnd', new THREE.BufferAttribute(new Float32Array(n * 4).map(() => R()), 4))
    g.setAttribute('reg', new THREE.BufferAttribute(new Float32Array(n).fill(-5), 1))
    const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: this.u, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
    this.points = new THREE.Points(g, m)
    this.points.frustumCulled = false
    this.points.renderOrder = 4
  }

  /** The name, once its typeface has arrived. */
  write(font: string) {
    const R = Math.random
    const big = lettering('VINEELA', font, 13.2)
    const small = lettering('CONSULTANCY', font, 13.2)
    const top = (l: P2[]) => l.reduce((a, p) => Math.max(a, p[1]), 0)
    const hb = top(big)
    const hs = top(small)
    const total = big.length + small.length
    this.put('p1', () => {
      if (R() < 0.03) return [(R() - 0.5) * 20, 1.4 + (R() - 0.5) * 9, (R() - 0.5) * 6]
      const first = R() * total < big.length
      const l = first ? big : small
      const [x, y] = l[(R() * l.length) | 0]
      return [x, y + 1.4 + (first ? hs + 0.3 : -hb - 0.3), (R() - 0.5) * 0.6]
    })
  }

  /** All the other shapes, a few at a time. */
  async fill(font: string, rest: () => Promise<void>) {
    const n = this.n
    const R = Math.random
    const g = this.points.geometry
    const put = this.put
    put('p2', () => [R(), ((R() * 4) | 0) * (PI2 / 4) + (R() - 0.5) * (R() < 0.7 ? 0.55 : 3), R() - 0.5])
    await rest()
    // Land, mostly its borders, then a little sea mist.
    const reg = new Float32Array(n).fill(-5)
    const polys = MAP_KEYS.map((k) => STATES[k] as P2[])
    const areas = polys.map((p) => Math.abs(THREE.ShapeUtils.area(p.map(([x, y]) => new THREE.Vector2(x, y)))))
    const sum = areas.reduce((a, b) => a + b)
    put('p3', (i) => {
      if (R() < 0.12) return [(R() - 0.5) * 26, -0.5 - R() * 1.2, Z.map + (R() - 0.5) * 26]
      let q = R() * sum
      let k = 0
      while (q > areas[k] && k < 4) q -= areas[k++]
      const p = polys[k]
      let at: P2 = p[0]
      if (R() < 0.34) {
        const j = (R() * p.length) | 0
        const b = p[(j + 1) % p.length]
        const s = R()
        at = [p[j][0] + (b[0] - p[j][0]) * s, p[j][1] + (b[1] - p[j][1]) * s]
      } else
        for (let t = 0; t < 60; t++) {
          const xs = p[(R() * p.length) | 0]
          const ys = p[(R() * p.length) | 0]
          const c: P2 = [xs[0] + (R() - 0.5) * 0.5, ys[1] + (R() - 0.5) * 0.5]
          if (within(c, p)) {
            at = c
            break
          }
        }
      reg[i] = [0, 1, 2, 3, 4][k]
      const [x, y, z] = mapPoint(at, 0.34 + R() * 0.1)
      if (Math.hypot(at[0] - 3.5, at[1] + 1.13) < 0.17) reg[i] = 5
      return [x, y, z + Z.map]
    })
    g.setAttribute('reg', new THREE.BufferAttribute(reg, 1))
    await rest()
    put('p4', () => {
      const outer = R()
      return [R() * PI2, outer < 0.6 ? 5.4 + R() ** 2 * 7 : 1 + R() * 14, outer < 0.6 ? -1.55 + (R() - 0.5) * 0.12 : (R() - 0.5) * 9]
    })
    put('p5', () => {
      const z = 6 - R() * 27
      return R() < 0.62 ? [(R() - 0.5) * 2.8 * (1 + Math.max(0, z) * 0.18), R() * 5, Z.room + z] : [(R() - 0.5) * 13, R() * 6, Z.room + z]
    })
    await rest()
    const path = new THREE.CatmullRomCurve3(STOPS.map((s) => new THREE.Vector3(...s)))
    const v = new THREE.Vector3()
    put('p6', () => {
      path.getPoint(R(), v)
      const far = R() < 0.4
      const a = R() * PI2
      const r = far ? 1.5 + R() * 7 : R() ** 2 * 1.3
      return [v.x + Math.cos(a) * r, v.y - 0.9 + (far ? (R() - 0.35) * 7 : (R() - 0.5) * 0.35), v.z + Math.sin(a) * r + Z.path]
    })
    put('p7', () => {
      const r = 0.7 + R() ** 0.75 * 9
      return [((R() * 3) | 0) * (PI2 / 3) + r * 0.62 + (R() - 0.5) * 0.7, r, (R() - 0.5) * 0.6 * Math.exp(-r * 0.2) + (R() < 0.12 ? (R() - 0.5) * 7 : 0)]
    })
    await rest()
    put('p8', (q) => {
      const i = (q * 7919) % n
      if (R() < 0.12) {
        const a = R() * PI2
        const r = 4.4 + R() * 1.4
        return [Math.cos(a) * r, Math.sin(a) * r * 0.22, Math.sin(a) * r]
      }
      const y = 1 - (i / n) * 2
      const r = Math.sqrt(Math.max(0, 1 - y * y))
      const a = i * 2.39996
      const k = 3.3 + (R() < 0.15 ? R() * 0.5 : 0)
      return [Math.cos(a) * r * k, y * k, Math.sin(a) * r * k]
    })
    await rest()
    const word = lettering('VINEELA', font, 13.4)
    const pick = () => word[(R() * word.length) | 0]
    put('p9', () => {
      if (R() < 0.12) return [(R() - 0.5) * 24, (R() - 0.5) * 10, Z.end + (R() - 0.5) * 8]
      const [x, y] = pick()
      return [x, y, Z.end + (R() - 0.5) * 0.5]
    })
  }
}

function within([x, y]: P2, p: P2[]) {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]
    const b = p[j]
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c
  }
  return c
}

/** Points inside a word, centred, `width` units across. */
function lettering(text: string, font: string, width: number): P2[] {
  const c = document.createElement('canvas')
  c.width = 900
  c.height = 220
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#fff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `800 190px ${font}`
  const k = Math.min(1, 860 / g.measureText(text).width)
  g.font = `800 ${190 * k}px ${font}`
  g.fillText(text, 450, 118)
  const d = g.getImageData(0, 0, 900, 220).data
  const out: P2[] = []
  let lo = 900
  let hi = 0
  for (let y = 0; y < 220; y += 2)
    for (let x = 0; x < 900; x += 2)
      if (d[(y * 900 + x) * 4 + 3] > 128) {
        out.push([x, y])
        lo = Math.min(lo, x)
        hi = Math.max(hi, x)
      }
  if (!out.length) return [[0, 0]]
  const s = width / (hi - lo)
  const my = out.reduce((a, p) => a + p[1], 0) / out.length
  return out.map(([x, y]) => [(x - (lo + hi) / 2 + Math.random() * 2) * s, (my - y + Math.random() * 2) * s])
}
