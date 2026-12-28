import * as THREE from 'three'

/**
 * A slow-moving nebula with far stars behind every chapter, tinted with the
 * chapter's colours. One sphere that travels with the camera, drawn first.
 */
export class Sky {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  readonly u = {
    uT: { value: 0 },
    uBg: { value: new THREE.Color('#02030a') },
    uA: { value: new THREE.Color('#ffc24d') },
    uB: { value: new THREE.Color('#5b9bff') },
    uK: { value: 1 },
  }
  constructor(lite: boolean) {
    const oct = 3
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(80, 72, 44),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        // The nebula is worked out per vertex (it is soft anyway), so the per-pixel work is
        // only the stars: cheap on any phone.
        vertexShader: /* glsl */ `
          uniform float uT;
          varying vec3 vDir;
          varying vec2 vM;
          float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          float n(vec3 p) {
            vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z);
          }
          void main() {
            vec3 d = normalize(position);
            vDir = d;
            vec3 p = d * 2.2 + vec3(uT * 0.012, uT * 0.008, -uT * 0.01);
            float v = 0.0; float a = 0.55;
            for (int i = 0; i < ${oct}; i++) { v += a * n(p); p = p * 2.03 + 1.7; a *= 0.5; }
            vM = vec2(smoothstep(0.42, 0.95, v), smoothstep(0.5, 1.0, n(d * 3.1 - uT * 0.01)));
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uT; uniform vec3 uBg; uniform vec3 uA; uniform vec3 uB; uniform float uK;
          varying vec3 vDir;
          varying vec2 vM;
          float h(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          void main() {
            vec3 d = normalize(vDir);
            vec3 col = uBg + uA * vM.x * 0.09 * uK + uB * vM.y * 0.12 * uK;
            // Far stars that twinkle: a small round dot inside a few of the cells.
            vec3 c = d * 90.0;
            vec3 g = floor(c);
            float s = h(g);
            float r = length(fract(c) - 0.5);
            float tw = 0.55 + 0.45 * sin(uT * (1.5 + s * 3.0) + s * 40.0);
            col += vec3(step(0.993, s) * smoothstep(0.16, 0.0, r) * tw * 0.6);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -10
  }
}
