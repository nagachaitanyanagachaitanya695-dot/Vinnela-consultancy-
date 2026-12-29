import * as THREE from 'three'

/** Streaks of light that rush past while the camera is on its way between two chapters. */
export class Warp {
  mesh: THREE.Mesh
  private u = {
    uS: { value: 0 },
    uK: { value: 0 },
    uA: { value: new THREE.Color('#ffc24d') },
    uB: { value: new THREE.Color('#5b9bff') },
  }
  constructor(n: number) {
    const at: number[] = []
    const idx: number[] = []
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 2.2 + Math.random() * 5.5
      const z = Math.random()
      for (const [e, l] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) at.push(a, r, z, e + l * 4)
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('aP', new THREE.Float32BufferAttribute(at, 4))
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((at.length / 4) * 3), 3))
    g.setIndex(idx)
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: /* glsl */ `
          attribute vec4 aP;
          uniform float uS, uK;
          varying float vA, vE, vB;
          void main() {
            float tail = step(1.5, aP.w);
            float side = aP.w - tail * 4.;
            float z = -42. * fract(aP.z - uS * 2.2);
            vec3 p = vec3(cos(aP.x) * aP.y, sin(aP.x) * aP.y, z - tail * (.4 + uK * 9.));
            p.xy += vec2(-sin(aP.x), cos(aP.x)) * side * .014;
            vA = uK * smoothstep(-42., -26., z) * smoothstep(0., -5., z) * (1. - tail);
            vE = side;
            vB = fract(aP.z * 7.);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uA, uB;
          varying float vA, vE, vB;
          void main() {
            gl_FragColor = vec4(mix(mix(uA, uB, vB), vec3(1.), .35) * vA * (1. - vE * vE), 1.);
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 5
    this.mesh.visible = false
  }
  /** `s` is the place on the flight, `k` how fast it goes, 0 to 1. */
  tick(s: number, k: number, tint: { a: THREE.Color; b: THREE.Color }) {
    this.mesh.visible = k > 0.01
    this.u.uS.value = s
    this.u.uK.value = k
    this.u.uA.value.copy(tint.a)
    this.u.uB.value.copy(tint.b)
  }
}
