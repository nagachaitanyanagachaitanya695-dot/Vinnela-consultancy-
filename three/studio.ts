import * as THREE from 'three'
import { light, type Matter } from './matter'

/**
 * The night studio: a dark sweep lit from both sides, a glossy floor that mirrors
 * what stands on it, neon rings and beads of paint and gold in the air.
 */

/** Phones blend light straight into the screen's colour space, which reads brighter. */
let gain = 1
export const setGlow = (v: number) => (gain = v)

/** The wall. One sphere that travels with the camera, drawn first. */
export class Backdrop {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  readonly u = {
    uBg: { value: new THREE.Color('#02030a') },
    uA: { value: new THREE.Color('#ff9d3a') },
    uB: { value: new THREE.Color('#2f62ff') },
    uK: { value: 0 },
  }
  constructor() {
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(80, 32, 20),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: /* glsl */ `
          uniform vec3 uBg, uA, uB; uniform float uK;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float l = max(dot(d, vec3(-.55, .2, -.81)), 0.); l *= l; l *= l;
            float r = max(dot(d, vec3(.62, .06, -.78)), 0.); r *= r; r *= r; r *= r;
            // The soft line where the floor turns up into the wall.
            float h = exp(-pow((d.y + .1) * 5., 2.));
            vec3 c = uBg * (1. - .35 * abs(d.y)) + (uB * (l * .06 + h * .03) + uA * r * .012) * uK;
            // A little grain, so the dark never shows bands.
            c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) * .004;
            gl_FragColor = vec4(max(c, 0.), 1.);
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -10
  }
}

/** The floor. Mirrored things are drawn below it and shine through where it is glanced at. */
export class Floor {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  readonly u = {
    uEnv: light.uEnv,
    uBg: { value: new THREE.Color('#02030a') },
    uA: { value: new THREE.Color('#ff9d3a') },
    uB: { value: new THREE.Color('#2f62ff') },
    uC: { value: new THREE.Vector3() },
    uK: { value: 0 },
  }
  constructor(lite: boolean) {
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        defines: lite ? { LITE: 1 } : {},
        transparent: true,
        depthWrite: false,
        fog: false,
        vertexShader: 'varying vec3 vP; void main(){ vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: /* glsl */ `
          uniform samplerCube uEnv;
          uniform vec3 uBg, uA, uB, uC; uniform float uK;
          varying vec3 vP;
          void main() {
            vec3 V = normalize(cameraPosition - vP);
            float inv = 1. - clamp(V.y, 0., 1.);
            float F = .05 + .5 * inv * inv * inv * inv;
            vec2 q = vP.xz - uC.xz;
            float far = length(q);
            float a = exp(-dot(q - vec2(4.6, -1.5), q - vec2(4.6, -1.5)) * .06);
            float b = exp(-dot(q + vec2(5., 1.5), q + vec2(5., 1.5)) * .045);
            vec3 c = uBg * .8 + uA * a * .035 + uB * b * .06;
            #ifndef LITE
              c += textureLod(uEnv, reflect(-V, vec3(0., 1., 0.)), 4.5).rgb * F * .1;
            #endif
            float o = (1. - F * 1.25) * smoothstep(36., 12., far) * uK;
            gl_FragColor = vec4(c, clamp(o, 0., .93));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -2
  }
}

/** Gives every solid part of `g` a reflection in the floor. It follows by itself. */
export function mirror(m: Matter, g: THREE.Object3D) {
  const out: THREE.Mesh[] = []
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material === m.solid) out.push(o)
  })
  return out.map((o) => {
    const r = o instanceof THREE.InstancedMesh ? new THREE.InstancedMesh(o.geometry, m.mirror, o.count) : new THREE.Mesh(o.geometry, m.mirror)
    if (o instanceof THREE.InstancedMesh) (r as THREE.InstancedMesh).instanceMatrix = o.instanceMatrix
    r.frustumCulled = false
    r.raycast = () => {}
    o.add(r)
    return r
  })
}

/** Everything below `cut` is hidden: that is where the floor starts. */
const tube = (color: string, k: number, cut: number) =>
  new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uT: light.uT, uK: { value: k }, uO: { value: 1 }, uCut: { value: cut } },
    vertexShader: 'varying vec2 vU; varying float vY; void main(){ vU = uv; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU; varying float vY; uniform vec3 uC; uniform float uT, uK, uO, uCut;
      void main(){ if (vY < uCut) discard; float h = fract(vU.x - uT * .09); float p = pow(h, 18.);
        vec3 c = mix(uC * 1.5, vec3(1.9, 1.8, 1.7), .42 + p * .5) * uK;
        gl_FragColor = vec4(c * uO, uO);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
  })
const halo = (color: string, R: number, w: number, k: number, cut: number) =>
  new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: k * gain }, uO: { value: 1 }, uR: { value: new THREE.Vector2(R, w) }, uCut: { value: cut } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uC; uniform vec2 uR; uniform float uK, uO, uCut;
      void main(){ if (vP.y < uCut) discard; float d = abs(length(vP) - uR.x) / uR.y; float g = max(0., exp(-d * 5.) - .0068) * .3 + exp(-d * d * 420.) * .42;
        gl_FragColor = vec4(uC * g * uK * uO, 1.);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })

export interface Neon {
  group: THREE.Group
  /** Brightness, 0 to 1. */
  set(v: number): void
}
/** Two circles of neon with their light in the air, and their reflection when `floor` is given (relative to the centre). */
export function neonRing(R: number, a: string, b: string, o: { few?: boolean; floor?: number; k?: number; r?: number } = {}): Neon {
  const group = new THREE.Group()
  const seg = o.few ? 90 : 160
  const k = o.k ?? 1
  const mats: THREE.ShaderMaterial[] = []
  const put = (rad: number, thick: number, c: string, z: number, bright: number) => {
    const g = new THREE.TorusGeometry(rad, thick, o.few ? 6 : 8, seg)
    const w = rad * (o.few ? 0.2 : 0.34)
    const flat = new THREE.RingGeometry(rad - w, rad + w, seg, 1)
    for (const down of o.floor === undefined ? [0] : [0, 1]) {
      const t = tube(c, bright * k * (down ? 0.4 : 1), o.floor ?? -99)
      const h = halo(c, rad, w, bright * k * (down ? 0.7 : 1), o.floor ?? -99)
      const m = new THREE.Mesh(g, t)
      const n = new THREE.Mesh(flat, h)
      if (down) {
        const y = 2 * o.floor!
        m.position.y = n.position.y = y
        m.scale.y = n.scale.y = -1
        t.side = THREE.DoubleSide
        m.renderOrder = n.renderOrder = -3
      }
      m.position.z = n.position.z = z
      mats.push(t, h)
      group.add(m)
      if (!down || !o.few) group.add(n)
    }
  }
  put(R, o.r ?? 0.03, a, 0, 1)
  put(R * 1.1, (o.r ?? 0.03) * 0.45, b, -0.06, 0.85)
  return { group, set: (v) => mats.forEach((m) => (m.uniforms.uO.value = v)) }
}

const PAINT: [string, number, number][] = [
  ['#ffa928', 1, 0.16],
  ['#1c46ff', 0.2, 0.14],
  ['#aeb9d6', 0, 0.3],
  ['#ffa928', 1, 0.16],
  ['#ff3f7c', 0, 0.5],
  ['#1c46ff', 0.2, 0.14],
]
/** Beads of paint, rubber and gold floating in the air: one drawing for all of them. */
export function beads(m: Matter, n: number, few: boolean, at: (i: number, r: () => number) => [number, number, number, number]) {
  let seed = 7 + n
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const g = new THREE.SphereGeometry(1, few ? 14 : 22, few ? 10 : 16)
  const c4 = new Uint8Array(n * 4)
  const s2 = new Uint8Array(n * 2)
  const im = new THREE.InstancedMesh(g, m.bead, n)
  const mat = new THREE.Matrix4()
  for (let i = 0; i < n; i++) {
    const [x, y, z, s] = at(i, rnd)
    im.setMatrixAt(i, mat.makeScale(s, s, s).setPosition(x, y, z))
    const [col, metal, rough] = PAINT[i % PAINT.length]
    const c = new THREE.Color(col)
    c4.set([Math.sqrt(c.r) * 255, Math.sqrt(c.g) * 255, Math.sqrt(c.b) * 255, metal * 255], i * 4)
    s2.set([rough * 255, 0], i * 2)
  }
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(c4, 4, true))
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(s2, 2, true))
  im.frustumCulled = false
  im.raycast = () => {}
  return im
}
