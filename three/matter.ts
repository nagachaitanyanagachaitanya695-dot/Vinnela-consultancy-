import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { GLYPHS } from './data/glyphs'

export type Mat = 'gold' | 'chrome' | 'blue' | 'sky' | 'white' | 'ink' | 'red' | 'green' | 'wood' | 'pink' | 'glass' | 'amber' | 'glowBlue' | 'glowGold' | 'glowPink' | 'glowMint' | 'glowWhite' | 'paint' | 'orange' | 'lime' | 'cedar' | 'rubber' | 'eraser' | 'carbon'

/** Values every solid thing reads. One object, so a change here reaches all of them. */
export const light = {
  uEnv: { value: null as THREE.Texture | null },
  uFogC: { value: new THREE.Color('#02030a') },
  uFog: { value: new THREE.Vector2(24, 62) },
  uKeyC: { value: new THREE.Color('#dfe8ff') },
  uFillC: { value: new THREE.Color('#5b9bff') },
  uRimA: { value: new THREE.Color('#ffc24d') },
  uRimB: { value: new THREE.Color('#5b9bff') },
  uLampP: { value: new THREE.Vector3() },
  uLampC: { value: new THREE.Color(0, 0, 0) },
  /** Height of the studio floor that mirrors what stands on it. */
  uFloor: { value: -99 },
  uT: { value: 0 },
}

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
  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const cam = new THREE.CubeCamera(0.1, 40, rt)
  cam.update(renderer, s)
  s.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    ;(m.material as THREE.Material)?.dispose()
  })
  light.uEnv.value = rt.texture
  return rt
}

const glossV = /* glsl */ `
attribute vec4 aC;
attribute vec2 aS;
uniform vec3 uC;
uniform vec3 uS;
uniform float uVert, uFloor, uT, uBob;
uniform mat3 uUv;
varying vec3 vN, vP, vC, vO;
varying vec3 vS;
varying vec2 vU;
void main() {
  vec4 p = vec4(position, 1.);
  vec3 n = normal;
  vO = position;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
    p.y += uBob * sin(uT * .7 + instanceMatrix[3].x * 2.3 + instanceMatrix[3].z);
  #endif
  p = modelMatrix * p;
  vP = p.xyz;
  vN = mat3(modelMatrix) * n;
  vU = (uUv * vec3(uv, 1.)).xy;
  vC = mix(uC, aC.rgb * aC.rgb, uVert);
  vS = mix(uS, vec3(aC.a, aS), uVert);
  #ifdef MIRROR
    p.y = 2. * uFloor - p.y;
  #endif
  gl_Position = projectionMatrix * viewMatrix * p;
}`

/** Gloss, metal, paper and neon in one small program: phones compile it once. */
const glossF = /* glsl */ `
uniform samplerCube uEnv;
uniform sampler2D uMap;
uniform vec3 uFogC, uKeyC, uFillC, uRimA, uRimB, uLampP, uLampC, uGlow;
uniform vec2 uFog;
uniform float uO, uTwo, uEnvK, uLit, uFloor;
varying vec3 vN, vP, vC, vO;
varying vec3 vS;
varying vec2 vU;
void main() {
  vec3 eye = cameraPosition;
  #ifdef MIRROR
    if (vP.y < uFloor) discard;
    eye.y = 2. * uFloor - eye.y;
  #endif
  vec3 toEye = eye - vP;
  float far = length(toEye);
  vec3 V = toEye / far;
  vec3 N = normalize(vN);
  float nv = dot(N, V);
  N *= mix(1., nv < 0. ? -1. : 1., uTwo);
  nv = clamp(mix(nv, abs(nv), uTwo), 0., 1.);
  vec3 base = vC * texture2D(uMap, vU).rgb;
  float metal = vS.x;
  float rough = vS.y;
  // Carbon fibre: a woven twill under clear lacquer. It melts into a plain dark tone when far away.
  vec2 wq = vec2(vO.x + vO.y + vO.z, vO.x - vO.y - vO.z) * 15.;
  float ww = max(fwidth(wq.x), fwidth(wq.y));
  float weave = step(.01, vS.z) * step(vS.z, .03) * (1. - smoothstep(.35, .9, ww));
  vec2 wf = fract(wq);
  float over = step(mod(floor(wq.x) - floor(wq.y), 4.), 1.5);
  float strand = mix(wf.y, wf.x, over);
  base *= 1. + weave * (mix(-.6, .7, over) + .5 * sin(strand * 3.1416) - .3);
  N = normalize(N + weave * (strand - .5) * mix(vec3(0., .1, .5), vec3(.5, .1, 0.), over));
  float inv = 1. - nv;
  float inv2 = inv * inv;
  vec3 f0 = mix(vec3(.045), base, metal);
  vec3 F = f0 + (max(vec3(1. - rough), f0) - f0) * inv2 * inv2 * inv;
  vec3 env = textureLod(uEnv, reflect(-V, N), rough * 7.5).rgb * uEnvK;
  vec3 key = normalize(vec3(-.45, .68, .58));
  float k = max(dot(N, key), 0.);
  float b = max(dot(N, vec3(.92, .12, .37)), 0.);
  vec3 L = uLampP - vP;
  float d2 = dot(L, L);
  vec3 lamp = uLampC * (.25 + .75 * max(dot(N, L * inversesqrt(d2 + .001)), 0.)) / (1. + d2 * .22);
  vec3 sky = mix(vec3(.04, .05, .12), vec3(.3, .36, .56), N.y * .5 + .5) * uLit;
  vec3 c = base * (1. - metal) * (sky + uKeyC * k * uLit + uFillC * b * .55 * uLit + lamp);
  float sp = pow(max(dot(N, normalize(key + V)), 0.), mix(220., 8., rough)) * mix(2.6, .1, rough);
  c += F * (env * mix(.4, 1., uLit) + uKeyC * sp * uLit) + base * metal * (lamp * .6 + (sky * .55 + uKeyC * k * .34 + uFillC * b * .1) * uLit);
  c += mix(uRimB, uRimA, smoothstep(-.4, .4, N.x)) * inv2 * inv2 * .8 * (1. - rough * .8) * uLit;
  c = mix(c, base * 2.1, vS.z) + uGlow;
  c = mix(c, uFogC, smoothstep(uFog.x, uFog.y, far));
  #ifdef MIRROR
    c = mix(c, uFogC, smoothstep(.2, 4.6, vP.y - uFloor));
  #endif
  gl_FragColor = vec4(c, clamp(uO + (1. - uO) * inv2 * .8, 0., 1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
blank.needsUpdate = true

export interface Gloss {
  color?: THREE.ColorRepresentation
  metal?: number
  rough?: number
  /** 1 is neon: no shading at all. */
  glow?: number
  map?: THREE.Texture
  opacity?: number
  env?: number
  /** Read colour and finish from the geometry. */
  vert?: boolean
  /** Shade both faces towards the reader. */
  two?: boolean
  /** How much of the studio light reaches it. */
  lit?: number
  /** How far instances float up and down. */
  bob?: number
  /** Drawn upside down below the studio floor, lit as the real one. */
  mirror?: boolean
}
export function gloss(o: Gloss = {}) {
  const glass = o.opacity !== undefined && o.opacity < 1
  if (o.map) o.map.updateMatrix()
  return new THREE.ShaderMaterial({
    defines: o.mirror ? { MIRROR: 1 } : {},
    vertexShader: glossV,
    fragmentShader: glossF,
    uniforms: {
      ...light,
      uC: { value: new THREE.Color(o.color ?? '#ffffff') },
      uS: { value: new THREE.Vector3(o.metal ?? 0, o.rough ?? 0.4, o.glow ?? 0) },
      uVert: { value: o.vert ? 1 : 0 },
      uMap: { value: o.map ?? blank },
      uUv: { value: o.map ? o.map.matrix : new THREE.Matrix3() },
      uO: { value: o.opacity ?? 1 },
      uTwo: { value: o.two ? 1 : 0 },
      uEnvK: { value: o.env ?? 1.15 },
      uLit: { value: o.lit ?? 1 },
      uBob: { value: o.bob ?? 0 },
      uGlow: { value: new THREE.Color(0, 0, 0) },
    },
    transparent: glass,
    depthWrite: !glass,
    side: o.mirror ? THREE.BackSide : o.two || glass ? THREE.DoubleSide : THREE.FrontSide,
  })
}

/** Plain light: neon rims, rings and lines. */
export function neon(color: THREE.ColorRepresentation, k = 1, o: { opacity?: number; add?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vC; uniform vec3 uC; void main() {
      vec4 p = vec4(position, 1.); vC = uC;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vC *= instanceColor;
      #endif
      gl_Position = projectionMatrix * modelViewMatrix * p;
    }`,
    fragmentShader: `varying vec3 vC; uniform float uO; void main() {
      gl_FragColor = vec4(vC * uO, uO);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    uniforms: { uC: { value: new THREE.Color(color).multiplyScalar(k) }, uO: { value: o.opacity ?? 1 } },
    transparent: !!o.add,
    depthWrite: !o.add,
    blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: o.add ? THREE.DoubleSide : THREE.FrontSide,
  })
}

/** Colour, metal, roughness, glow. */
const FINISH: Record<Mat, [string, number, number, number]> = {
  gold: ['#ffa928', 1, 0.2, 0],
  chrome: ['#dfe8ff', 1, 0.12, 0],
  blue: ['#1c46ff', 0.35, 0.2, 0],
  sky: ['#3fa9ff', 0.3, 0.22, 0],
  white: ['#c9d1e6', 0.05, 0.36, 0],
  ink: ['#0b1030', 0.55, 0.28, 0],
  red: ['#e0263f', 0.25, 0.26, 0],
  green: ['#10a66a', 0.3, 0.25, 0],
  wood: ['#8a4a22', 0.08, 0.42, 0],
  pink: ['#ff4f93', 0.3, 0.24, 0],
  glass: ['#9cc4ff', 0.1, 0.05, 0],
  amber: ['#ffa21f', 0.1, 0.1, 0.45],
  glowBlue: ['#4f86ff', 0, 1, 1],
  glowGold: ['#ffb63a', 0, 1, 1],
  glowPink: ['#ff5c9d', 0, 1, 1],
  glowMint: ['#4df0c0', 0, 1, 1],
  glowWhite: ['#ffffff', 0, 1, 1],
  paint: ['#ffa012', 0, 0.16, 0],
  orange: ['#ff4a14', 0, 0.2, 0],
  lime: ['#8fd62f', 0, 0.2, 0],
  cedar: ['#e0a468', 0, 0.55, 0],
  rubber: ['#161b2a', 0, 0.62, 0],
  eraser: ['#ff4670', 0, 0.5, 0],
  // The last number marks the weave.
  carbon: ['#10131f', 0.35, 0.18, 0.02],
}

export class Matter {
  halo: THREE.CanvasTexture
  /** Reads its look from the geometry, so one mesh can hold every solid part of an object. */
  solid = gloss({ vert: true })
  mirror = gloss({ vert: true, mirror: true })
  bead = gloss({ vert: true, bob: 0.09 })
  clear = gloss({ vert: true, opacity: 0.22, env: 2.2 })
  amber = gloss({ vert: true, opacity: 0.8 })
  constructor() {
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
  of(k: Mat) {
    const [color, metal, rough, glow] = FINISH[k]
    return gloss({ color, metal, rough, glow })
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
    const out = new THREE.Group()
    const heap: Record<'solid' | 'clear' | 'amber', THREE.BufferGeometry[]> = { solid: [], clear: [], amber: [] }
    for (const [k, list] of this.bag) {
      const [color, metal, rough, glow] = FINISH[k]
      const c = new THREE.Color(color)
      const px = [Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b), metal].map((v) => Math.round(v * 255))
      const fin = [rough, glow].map((v) => Math.round(v * 255))
      for (const g of list) {
        const n = g.attributes.position.count
        const a = new Uint8Array(n * 4)
        const b = new Uint8Array(n * 2)
        for (let i = 0; i < n; i++) {
          a.set(px, i * 4)
          b.set(fin, i * 2)
        }
        g.setAttribute('aC', new THREE.BufferAttribute(a, 4, true))
        g.setAttribute('aS', new THREE.BufferAttribute(b, 2, true))
        heap[k === 'glass' ? 'clear' : k === 'amber' ? 'amber' : 'solid'].push(g)
      }
    }
    for (const k of ['solid', 'amber', 'clear'] as const) {
      if (!heap[k].length) continue
      const mesh = new THREE.Mesh(mergeGeometries(heap[k], false), matter[k])
      mesh.renderOrder = k === 'clear' ? 3 : k === 'amber' ? 2 : 0
      out.add(mesh)
      heap[k].forEach((g) => g.dispose())
    }
    return out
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
