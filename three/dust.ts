import * as THREE from 'three'
import { STATES, type P2 } from './data/south-india'
import { BOOK, STOPS, Z } from './views'

const PI2 = Math.PI * 2
/** World scale of the map. */
export const MAP = 1.95
export const mapPoint = ([x, y]: P2, h = 0): [number, number, number] => [(x - 3.25) * MAP, h, -y * MAP]
export const MAP_KEYS = ['tg', 'ap', 'ka', 'tn', 'kl'] as const

const vert = /* glsl */ `
attribute vec3 p1, p2, p3, p4, p5, p6, p7, p8, p9;
attribute vec4 rnd;
attribute float reg;
uniform float uD, uT, uPx, uReg, uPulse, uRoom, uFar;
uniform vec3 uA, uB, uBook, uZ1, uPtr;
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
  float u = fract(p2.x + uT * .045 * (.6 + rnd.y));
  float r = (.12 + pow(u, 1.45) * 4.4) * (1. + p2.z * .35);
  float an = p2.y + u * 6.4 + uT * .32;
  vec3 book = uBook + vec3(cos(an) * r, .25 + pow(u, .82) * 6.6, sin(an) * r);
  float a4 = p4.x + uT * (.5 / p4.y);
  vec3 ring = vec3(cos(a4) * p4.y, p4.z, sin(a4) * p4.y + uZ1.x);
  float a7 = p7.x + uT * (.7 / (p7.y + .6));
  vec3 disc = vec3(cos(a7) * p7.y, p7.z, sin(a7) * p7.y + uZ1.y);
  float a8 = uT * .1;
  vec3 g = vec3(p8.x * cos(a8) + p8.z * sin(a8), p8.y, -p8.x * sin(a8) + p8.z * cos(a8) + uZ1.z);

  vec3 p = position * w(d, 0.) + p1 * w(d, 1.) + book * w(d, 2.) + p3 * w(d, 3.) + ring * w(d, 4.) + p5 * w(d, 5.) + p6 * w(d, 6.) + disc * w(d, 7.) + g * w(d, 8.) + p9 * w(d, 9.);
  float m = sin(e * PI);
  vec3 wild = vec3(sin(rnd.y * 41. + uT * .5 + p.y * .4), cos(rnd.z * 37. + uT * .45 + p.x * .4), sin(rnd.w * 31. + uT * .55));
  p += m * wild * 2.6;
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
  float tw = .62 + .38 * sin(uT * (1. + rnd.w * 2.) + rnd.x * 40.);
  float fadeBook = mix(1., smoothstep(0., .06, u) * smoothstep(1., .7, u), w(d, 2.));
  vA = tw * fadeBook * (1. + lit * .8) * smoothstep(uFar + 36., uFar + 8., -mv.z) * smoothstep(uFar * .1, uFar * .42, -mv.z);
  // Finer dust in the classroom, so the board stays readable.
  float indoors = w(d, 5.) * smoothstep(-1., -4., p.z - uRoom);
  vA *= 1. - indoors * .62;
  float size = (1. + rnd.w * rnd.w * 3.4) * (1. - indoors * .45) * (1. + uPulse * .5);
  gl_PointSize = clamp(uPx * size / -mv.z, 1., 40.);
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
    uA: { value: new THREE.Color('#fff') },
    uB: { value: new THREE.Color('#ffc24d') },
    uBook: { value: new THREE.Vector3(...BOOK) },
    uZ1: { value: new THREE.Vector3(Z.ring, Z.form, Z.globe) },
    uPtr: { value: new THREE.Vector3(0, -99, 0) },
    uWave: { value: new THREE.Vector4(0, 0, 0, 9) },
  }

  constructor(n: number, font: string) {
    const g = new THREE.BufferGeometry()
    const R = Math.random
    const put = (name: string, f: (i: number) => ArrayLike<number>) => {
      const a = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) a.set(f(i), i * 3)
      g.setAttribute(name, new THREE.BufferAttribute(a, 3))
    }
    put('position', () => {
      const a = R() * PI2
      const r = 3 + R() ** 0.6 * 15
      return [Math.cos(a) * r, 1.4 + (R() - 0.5) * 3, Math.sin(a) * r - 4]
    })
    const word = lettering('VINEELA', font, 13.4)
    const pick = () => word[(R() * word.length) | 0]
    put('p1', () => {
      if (R() < 0.05) return [(R() - 0.5) * 20, 1.4 + (R() - 0.5) * 8, (R() - 0.5) * 6]
      const [x, y] = pick()
      return [x, y + 1.4, (R() - 0.5) * 0.7]
    })
    put('p2', () => [R(), ((R() * 4) | 0) * (PI2 / 4) + (R() - 0.5) * (R() < 0.7 ? 0.55 : 3), R() - 0.5])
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
    put('p4', () => {
      const outer = R()
      return [R() * PI2, outer < 0.6 ? 5.4 + R() ** 2 * 7 : 1 + R() * 14, outer < 0.6 ? -1.55 + (R() - 0.5) * 0.12 : (R() - 0.5) * 9]
    })
    put('p5', () => {
      const z = 6 - R() * 27
      return R() < 0.62 ? [(R() - 0.5) * 2.8 * (1 + Math.max(0, z) * 0.18), R() * 5, Z.room + z] : [(R() - 0.5) * 13, R() * 6, Z.room + z]
    })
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
    put('p8', (i) => {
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
    put('p9', () => {
      if (R() < 0.12) return [(R() - 0.5) * 24, (R() - 0.5) * 10, Z.end + (R() - 0.5) * 8]
      const [x, y] = pick()
      return [x, y, Z.end + (R() - 0.5) * 0.5]
    })
    const rnd = new Float32Array(n * 4).map(() => R())
    g.setAttribute('rnd', new THREE.BufferAttribute(rnd, 4))
    g.setAttribute('reg', new THREE.BufferAttribute(reg, 1))
    const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: this.u, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
    this.points = new THREE.Points(g, m)
    this.points.frustumCulled = false
    this.points.renderOrder = 4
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
