import * as THREE from 'three'
import { Z } from './views'

/** Two ribbons of light that wind along the whole flight and frame every chapter. */
export class Flow {
  mesh: THREE.Mesh
  u = {
    uT: { value: 0 },
    uA: { value: new THREE.Color('#ffc24d') },
    uB: { value: new THREE.Color('#5b9bff') },
    uOn: { value: 0 },
    uWide: { value: 1 },
    uPush: { value: 0 },
  }
  constructor(lite: boolean) {
    const n = lite ? 620 : 1100
    const top = 7
    const end = Z.end - 6
    const pos: number[] = []
    const idx: number[] = []
    for (let r = 0; r < 2; r++) {
      const base = pos.length / 4
      for (let i = 0; i <= n; i++) {
        const z = top + ((end - top) * i) / n
        for (const e of [-1, 1]) pos.push(z, e, r, i / n)
      }
      for (let i = 0; i < n; i++) {
        const k = base + i * 2
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('aP', new THREE.Float32BufferAttribute(pos, 4))
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 4) * 3), 3))
    g.setIndex(idx)
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
        attribute vec4 aP;
        uniform float uT, uWide, uPush;
        varying float vE, vL, vK, vR;
        vec3 at(float z, float r) {
          float a = z * .135 + r * 3.1416 + uT * .16;
          float s = z * .31 + r * 2.;
          float R = 4.7 + sin(s + uT * .5) * 1.1 + uPush * 1.6;
          return vec3(cos(a) * R * uWide, sin(a) * R * .72 + .7 + sin(s * 1.7 - uT * .8) * .35, z);
        }
        void main() {
          float z = aP.x;
          vec3 p = at(z, aP.z);
          vec3 t = normalize(at(z - .4, aP.z) - p);
          float tw = z * .42 + uT * .7 + aP.z * 1.7;
          vec3 up = normalize(cross(t, vec3(cos(tw), sin(tw), .2)));
          float w = .34 + .2 * sin(z * .9 + uT * 1.3 + aP.z * 3.);
          p += up * aP.y * w;
          vec4 mv = viewMatrix * vec4(p, 1.);
          vE = aP.y;
          vL = z;
          vR = aP.z;
          // Never over the classroom, never in the reader's face, never far away.
          float room = smoothstep(${(Z.room + 13).toFixed(1)}, ${(Z.room + 7).toFixed(1)}, z) * smoothstep(${(Z.room - 34).toFixed(1)}, ${(Z.room - 26).toFixed(1)}, z);
          vK = smoothstep(4.5, 11., -mv.z) * smoothstep(48., 26., -mv.z) * (1. - room);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA, uB;
        uniform float uT, uOn;
        varying float vE, vL, vK, vR;
        void main() {
          float e = abs(vE);
          float s = sin(vL * 1.9 + vE * 2.4 + uT * 5.) * .5 + .5;
          float q = sin(vL * 5.3 - vE * 5. + uT * 8.6) * .5 + .5;
          float streak = pow(s, 2.) * .75 + s * q * .7 + .16;
          float rim = smoothstep(.72, .98, e) * 1.1;
          float body = (1. - e * e) * streak;
          vec3 c = mix(uB, uA, clamp(vR * .8 + s * .35, 0., 1.));
          c = mix(c, vec3(1., .97, .9), pow(s * q, 3.) * .8);
          float a = (body + rim * (.4 + s)) * smoothstep(1., .96, e) * vK * uOn;
          gl_FragColor = vec4(c * a, 1.);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
    this.mesh = new THREE.Mesh(g, m)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
  }
}
