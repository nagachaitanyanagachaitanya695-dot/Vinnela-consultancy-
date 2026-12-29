import * as THREE from 'three'
import { Thing, at, type Matter } from './matter'

const PI = Math.PI
type P = [number, number]
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 16): P[] => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(a0 + ((a1 - a0) * i) / n) * r, cy + Math.sin(a0 + ((a1 - a0) * i) / n) * r])

/** Every object fits roughly in a sphere of radius 1. */
export type Maker = (t: Thing) => void

export const pencil: Maker = (t) => {
  const r = 0.2
  t.cyl('paint', r, r, 1.5, at(0, 0.1), 6)
  t.cyl('chrome', r * 1.02, r * 1.02, 0.28, at(0, 0.98))
  for (let i = 0; i < 4; i++) t.ring('chrome', r * 1.02, 0.016, at(0, 0.88 + i * 0.066, 0, PI / 2), 36)
  t.turn('eraser', [[0, 0.3], [r * 0.6, 0.29], [r * 0.9, 0.24], [r * 0.98, 0.14], [r * 0.98, 0]], at(0, 1.11), 28)
  t.cyl('cedar', r, 0.06, 0.34, at(0, -0.82), 6)
  t.cyl('ink', 0.06, 0.004, 0.12, at(0, -1.05), 12)
}
export const atom: Maker = (t) => {
  for (const [x, y, z, m] of [[0, 0.1, 0, 'red'], [0.13, -0.06, 0.05, 'sky'], [-0.13, -0.05, 0.04, 'sky'], [0, -0.02, -0.14, 'red'], [0.02, -0.12, 0.12, 'red']] as const) t.ball(m, 0.16, at(x, y, z), 24)
  for (let i = 0; i < 3; i++) {
    const m = at(0, 0, 0, PI / 2 - 0.35, 0, 0).premultiply(at(0, 0, 0, 0, 0, (i * PI) / 3))
    t.ring('chrome', 0.94, 0.018, m)
    const a = i * 2.1 + 0.6
    t.ball('glowGold', 0.075, at(Math.cos(a) * 0.94, Math.sin(a) * 0.94, 0).premultiply(m), 16)
  }
}
export const globe: Maker = (t) => {
  t.ball('blue', 0.72, at(0, 0.12), 48)
  for (let i = 1; i < 6; i++) {
    const y = -0.72 + (i / 6) * 1.44
    t.ring('gold', Math.sqrt(0.72 ** 2 - y * y) + 0.004, 0.007, at(0, y + 0.12, 0, PI / 2), 64)
  }
  for (let i = 0; i < 6; i++) t.ring('gold', 0.726, 0.007, at(0, 0.12, 0, 0, (i * PI) / 6), 64)
  t.ring('chrome', 0.86, 0.035, at(0, 0.12, 0, 0, 0, -PI / 2 + 0.4), 64, PI)
  t.cyl('chrome', 0.04, 0.04, 0.26, at(0, -0.86))
  t.turn('ink', [[0, 0.1], [0.1, 0.08], [0.34, 0.02], [0.44, -0.04], [0.44, -0.08], [0, -0.08]], at(0, -1.0))
}
export const flask: Maker = (t) => {
  t.turn('glass', [[0, -0.86], [0.66, -0.86], [0.74, -0.8], [0.72, -0.68], [0.24, 0.28], [0.22, 0.34], [0.22, 0.86], [0.28, 0.92]])
  t.turn('amber', [[0, -0.82], [0.64, -0.82], [0.68, -0.76], [0.44, -0.24], [0, -0.24]])
  for (const [x, y, r] of [[0.1, -0.05, 0.06], [-0.08, 0.14, 0.045], [0.04, 0.38, 0.035], [-0.03, 0.62, 0.05], [0.1, 1.06, 0.05]]) t.ball('glowGold', r, at(x, y), 14)
}
export const molecule: Maker = (t) => {
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    const b = ((i + 1) * PI) / 3
    const R = 0.56
    const p = new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, i % 2 ? 0.1 : -0.1)
    const q = new THREE.Vector3(Math.cos(b) * R, Math.sin(b) * R, i % 2 ? -0.1 : 0.1)
    t.ball(i % 2 ? 'blue' : 'ink', 0.19, at(p.x, p.y, p.z), 28)
    rod(t, 'chrome', p, q, 0.045)
    const o = p.clone().multiplyScalar(1.72)
    rod(t, 'chrome', p, o, 0.035)
    t.ball(i % 3 === 0 ? 'red' : 'white', 0.12, at(o.x, o.y, o.z), 22)
  }
}
const rod = (t: Thing, m: 'chrome' | 'gold' | 'white', a: THREE.Vector3, b: THREE.Vector3, r: number) => {
  const d = b.clone().sub(a)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
  t.cyl(m, r, r, d.length(), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), 12)
}
export const dna: Maker = (t) => {
  const n = 15
  const p = (i: number, k: number): [number, number, number] => {
    const a = i * 0.46 + k * PI
    return [Math.cos(a) * 0.42, -1 + (i / (n - 1)) * 2, Math.sin(a) * 0.42]
  }
  for (const k of [0, 1]) t.tube(k ? 'gold' : 'blue', Array.from({ length: n }, (_, i) => p(i, k)), 0.065, undefined, 90)
  for (let i = 1; i < n - 1; i++) {
    const a = new THREE.Vector3(...p(i, 0))
    const b = new THREE.Vector3(...p(i, 1))
    rod(t, 'white', a, b, 0.024)
    t.ball(i % 2 ? 'pink' : 'green', 0.07, at((a.x * 2 + b.x) / 3, a.y, (a.z * 2 + b.z) / 3), 14)
  }
}
export const laptop: Maker = (t) => {
  t.box('chrome', 1.7, 0.07, 1.1, at(0, -0.52, 0.1), 0.03)
  t.box('ink', 1.5, 0.02, 0.56, at(0, -0.476, -0.04), 0.01)
  const m = at(0, 0.06, -0.62, -0.22)
  t.box('chrome', 1.7, 1.12, 0.05, m, 0.025)
  t.box('ink', 1.58, 1.0, 0.02, at(0, 0, 0.03).premultiply(m), 0.01)
  const rows: [number, number, 'glowBlue' | 'glowGold' | 'glowPink' | 'glowMint'][][] = [
    [[0, 0.3, 'glowPink'], [0.36, 0.5, 'glowBlue']],
    [[0.14, 0.42, 'glowMint'], [0.62, 0.28, 'glowGold']],
    [[0.14, 0.24, 'glowBlue'], [0.44, 0.52, 'glowMint']],
    [[0.28, 0.6, 'glowGold']],
    [[0.14, 0.34, 'glowPink'], [0.54, 0.22, 'glowBlue']],
    [[0, 0.22, 'glowBlue']],
  ]
  rows.forEach((r, i) => r.forEach(([x, w, c]) => t.box(c, w, 0.055, 0.012, at(-0.66 + x + w / 2, 0.36 - i * 0.145, 0.046).premultiply(m), 0.005)))
}
export const coins: Maker = (t) => {
  const stack = (x: number, z: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const j = Math.sin(i * 7.3 + x * 9) * 0.03
      t.cyl('gold', 0.34, 0.34, 0.105, at(x + j, -0.8 + i * 0.125, z + j), 40)
      t.ring('gold', 0.3, 0.018, at(x + j, -0.745 + i * 0.125, z + j, PI / 2), 40)
    }
  }
  stack(-0.48, 0, 6)
  stack(0.42, -0.16, 11)
  stack(0.1, 0.52, 3)
}
export const bars: Maker = (t) => {
  const h = [0.4, 0.66, 0.58, 0.98, 1.3]
  h.forEach((v, i) => t.box(i === 4 ? 'gold' : i % 2 ? 'sky' : 'blue', 0.27, v, 0.27, at(-0.76 + i * 0.38, -0.85 + v / 2), 0.035))
  const l = h.map((v, i): [number, number, number] => [-0.76 + i * 0.38, -0.85 + v + 0.2, 0.05])
  t.tube('glowPink', l, 0.026)
  l.forEach((p) => t.ball('glowWhite', 0.05, at(...p), 14))
}
export const calculator: Maker = (t) => {
  const m = at(0, 0, 0, -0.18)
  t.box('gold', 1.2, 1.76, 0.14, m, 0.07)
  t.box('ink', 1.14, 1.7, 0.2, m, 0.09)
  t.box('green', 0.94, 0.34, 0.03, at(0, 0.58, 0.1).premultiply(m), 0.015)
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) t.box(c < 3 ? 'rubber' : r < 3 ? 'paint' : 'eraser', 0.2, 0.2, 0.12, at(-0.36 + c * 0.24, 0.22 - r * 0.26, 0.12).premultiply(m), 0.05)
}
export const cricket: Maker = (t) => {
  for (const x of [-0.17, 0, 0.17]) t.cyl('gold', 0.045, 0.045, 1.5, at(x - 0.36, -0.12, -0.2), 18)
  for (const x of [-0.45, -0.27]) t.cyl('wood', 0.03, 0.03, 0.2, at(x, 0.65, -0.2, 0, 0, PI / 2), 12)
  const m = at(0.34, 0, 0.12, 0, -0.35, -0.42)
  t.slab('wood', [[-0.19, -0.92], [0.19, -0.92], [0.2, 0.3], [0.06, 0.46], [-0.06, 0.46], [-0.2, 0.3]], 0.12, m, 0.035)
  t.cyl('red', 0.055, 0.055, 0.62, at(0, 0.76).premultiply(m), 18)
  t.ball('red', 0.22, at(-0.4, -0.64, 0.42), 32)
  for (const k of [-0.03, 0.03]) t.ring('white', 0.217, 0.009, at(-0.4 + k, -0.64, 0.42, 0, PI / 2 - 0.4), 40)
}
export const palette: Maker = (t) => {
  const pts: P[] = Array.from({ length: 44 }, (_, i) => {
    const a = (i / 44) * PI * 2
    const r = 0.86 - 0.26 * Math.exp(-(((a - 5.2) / 0.36) ** 2))
    return [Math.cos(a) * r * 1.08, Math.sin(a) * r * 0.86]
  })
  const m = at(0, 0, 0, -0.35, 0.1)
  t.slab('wood', pts, 0.07, m, 0.03, [arc(0.42, -0.2, 0.12, 0, PI * 2, 18).reverse()])
  ;(['red', 'gold', 'blue', 'green', 'pink'] as const).forEach((c, i) => t.ball(c, 0.15, at(Math.cos(1.0 + i * 0.62) * 0.6, Math.sin(1.0 + i * 0.62) * 0.48, 0.08, 0, 0, 0, [1, 1, 0.42]).premultiply(m), 24))
  const b = at(0.3, 0.1, 0.34, 0.3, 0, -0.7)
  t.cyl('ink', 0.035, 0.022, 1.2, at(0, -0.3).premultiply(b), 14)
  t.cyl('chrome', 0.05, 0.05, 0.18, at(0, 0.36).premultiply(b), 16)
  t.turn('pink', [[0, 0], [0.05, 0], [0.075, 0.12], [0.04, 0.26], [0, 0.34]], at(0, 0.44).premultiply(b), 18)
}
export const tabla: Maker = (t) => {
  const drum = (x: number, z: number, s: number, body: 'wood' | 'chrome', bulge: number) => {
    const m = at(x, -0.1, z, 0.12, 0, x * -0.16, s)
    t.turn(body, [[0, -0.62], [0.4, -0.62], [0.52 * bulge, -0.3], [0.5 * bulge, 0], [0.42, 0.42]], m)
    t.cyl('white', 0.43, 0.43, 0.05, at(0, 0.45).premultiply(m), 48)
    t.cyl('ink', 0.17, 0.17, 0.02, at(0, 0.485, 0).premultiply(m), 36)
    t.ring('gold', 0.44, 0.045, at(0, 0.43, 0, PI / 2).premultiply(m), 60)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2
      rod(t, 'white', new THREE.Vector3(Math.cos(a) * 0.45, 0.4, Math.sin(a) * 0.45).applyMatrix4(m), new THREE.Vector3(Math.cos(a + 0.2) * 0.44, -0.56, Math.sin(a + 0.2) * 0.44).applyMatrix4(m), 0.012)
    }
    t.ring('red', 0.5, 0.09, at(0, -0.7, 0, PI / 2).premultiply(m), 48)
  }
  drum(-0.5, 0.05, 1.02, 'chrome', 1.16)
  drum(0.56, 0, 0.88, 'wood', 0.98)
}
export const blocks: Maker = (t) => {
  const cube = (x: number, y: number, z: number, ry: number, c: 'red' | 'blue' | 'gold', k: 'A' | 'B' | 'C') => {
    const m = at(x, y, z, 0, ry)
    t.box(c, 0.76, 0.76, 0.76, m, 0.09)
    const o = c === 'gold' ? 'ink' : 'white'
    t.glyph(o, k, 0.46, 0.05, at(0, 0, 0.38).premultiply(m))
    t.glyph(o, k, 0.46, 0.05, at(-0.38, 0, 0, 0, -PI / 2).premultiply(m))
    t.glyph(o, k, 0.46, 0.05, at(0.38, 0, 0, 0, PI / 2).premultiply(m))
  }
  cube(-0.44, -0.5, 0, 0.2, 'blue', 'A')
  cube(0.44, -0.5, 0.06, -0.24, 'red', 'B')
  cube(0.02, 0.28, 0.02, 0.35, 'gold', 'C')
}
export const cap: Maker = (t) => {
  t.box('carbon', 1.5, 0.06, 1.5, at(0, 0.26, 0, 0, PI / 4), 0.02)
  for (let i = 0; i < 4; i++) t.box('gold', 1.53, 0.05, 0.03, at(0, 0.25, 0, 0, PI / 4 + (i * PI) / 2).multiply(at(0, 0, 0.75)), 0.012)
  t.turn('blue', [[0.46, 0.22], [0.5, 0.22], [0.53, 0], [0.55, -0.2], [0.53, -0.24], [0.47, -0.24], [0.45, 0.2]])
  t.ring('gold', 0.55, 0.026, at(0, -0.2, 0, PI / 2), 60)
  t.cyl('gold', 0.075, 0.085, 0.05, at(0, 0.31), 24)
  t.ball('gold', 0.05, at(0, 0.34), 16)
  t.tube('gold', [[0, 0.35, 0], [0.3, 0.37, 0.05], [0.7, 0.33, 0.1], [1.0, 0.27, 0.1], [1.06, 0.08, 0.1], [1.06, -0.14, 0.1]], 0.022)
  t.ball('gold', 0.055, at(1.06, -0.17, 0.1), 14)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * PI * 2
    t.cyl('gold', 0.014, 0.012, 0.34, at(1.06 + Math.cos(a) * 0.045, -0.35, 0.1 + Math.sin(a) * 0.045, Math.sin(a) * -0.1, 0, Math.cos(a) * 0.1), 7)
  }
}
export const school: Maker = (t) => {
  t.box('white', 1.9, 0.12, 0.9, at(0, -0.7), 0.02)
  t.box('white', 1.7, 0.1, 0.78, at(0, -0.59), 0.02)
  for (let i = 0; i < 6; i++) t.cyl('gold', 0.07, 0.08, 0.84, at(-0.7 + i * 0.28, -0.12, 0.28), 20)
  t.box('blue', 1.46, 0.84, 0.36, at(0, -0.12, -0.1), 0.02)
  t.box('white', 1.74, 0.12, 0.8, at(0, 0.36), 0.02)
  t.slab('gold', [[-0.92, 0.42], [0.92, 0.42], [0, 0.92]], 0.7, undefined, 0.02)
  t.ball('glowGold', 0.1, at(0, 0.6, 0.4), 20)
}
export const board: Maker = (t) => {
  t.box('gold', 1.7, 1.2, 0.08, at(0, 0.12), 0.05)
  t.box('ink', 1.56, 1.06, 0.06, at(0, 0.12, 0.03), 0.03)
  ;(['glowBlue', 'glowGold', 'glowPink'] as const).forEach((c, i) => {
    t.box(c, 0.16, 0.16, 0.02, at(-0.56, 0.44 - i * 0.32, 0.07), 0.01)
    t.box('white', 0.8 - (i % 2) * 0.2, 0.06, 0.02, at(0.04 - (i % 2) * 0.1, 0.47 - i * 0.32, 0.07), 0.01)
    t.box('sky', 0.5, 0.045, 0.02, at(-0.11, 0.37 - i * 0.32, 0.07), 0.01)
  })
  for (const x of [-0.6, 0.6]) t.cyl('chrome', 0.035, 0.035, 0.5, at(x, -0.7), 14)
}
export const letter: Maker = (t) => {
  t.box('white', 1.16, 1.5, 0.05, at(-0.08, 0, 0, 0, 0, 0.08), 0.03)
  for (let i = 0; i < 6; i++) t.box(i ? 'sky' : 'blue', 0.82 - (i % 3) * 0.16, 0.05, 0.02, at(-0.14 - (i % 3) * 0.08, 0.5 - i * 0.18, 0.04, 0, 0, 0.08), 0.01)
  const m = at(0.5, -0.24, 0.26, 0.5, 0, -0.7, 0.62)
  const p = new Thing()
  pencil(p)
  for (const [k, g] of p.parts()) t.add(k, g, m)
}
export const tick: Maker = (t) => {
  t.ring('chrome', 0.9, 0.07)
  t.cyl('blue', 0.84, 0.84, 0.1, at(0, 0, 0, PI / 2), 60)
  t.slab('gold', [[-0.5, 0.02], [-0.34, 0.18], [-0.12, -0.06], [0.36, 0.46], [0.52, 0.3], [-0.12, -0.4]], 0.2, at(0, 0, 0.1), 0.03)
}
/** A rounded panel, `w` by `h`, with an optional speech tail on one side. */
const panel = (w: number, h: number, r: number, tail: -1 | 0 | 1 = 0): P[] => {
  const x = w / 2 - r
  const y = h / 2 - r
  const p = [...arc(x, y, r, 0, PI / 2, 8), ...arc(-x, y, r, PI / 2, PI, 8), ...arc(-x, -y, r, PI, PI * 1.5, 8), ...arc(x, -y, r, PI * 1.5, PI * 2, 8)]
  if (tail === -1) p.splice(18, 9, [-w / 2, -y], [-w / 2 - 0.16, -h / 2 - 0.1], [-x + 0.06, -h / 2])
  if (tail === 1) p.splice(27, 9, [x - 0.06, -h / 2], [w / 2 + 0.16, -h / 2 - 0.1], [w / 2, -y])
  return p
}
export const handset: Maker = (t) => {
  t.slab('chrome', panel(1.5, 2.9, 0.26), 0.13, undefined, 0.035)
  t.slab('ink', panel(1.42, 2.82, 0.22), 0.03, at(0, 0, 0.1), 0.012)
  t.slab('green', panel(1.3, 0.36, 0.12), 0.02, at(0, 1.16, 0.125), 0.008)
  t.cyl('white', 0.1, 0.1, 0.03, at(-0.46, 1.16, 0.145, PI / 2), 24)
  t.box('white', 0.5, 0.055, 0.02, at(-0.04, 1.2, 0.145), 0.01)
  t.box('glowMint', 0.3, 0.035, 0.02, at(-0.14, 1.1, 0.145), 0.008)
  t.slab('white', panel(0.98, 0.24, 0.115), 0.02, at(-0.14, -1.2, 0.125), 0.008)
  t.cyl('glowMint', 0.12, 0.12, 0.03, at(0.5, -1.2, 0.135, PI / 2), 28)
}
/** A chat message. Sent ones are green and carry two ticks. */
export const bubble = (sent: boolean, w: number, lines: number[]): Maker => (t) => {
  const h = 0.24 + lines.length * 0.15
  t.slab(sent ? 'green' : 'white', panel(w, h, 0.13, sent ? 1 : -1), 0.07, undefined, 0.025)
  lines.forEach((l, i) => t.box(sent ? 'white' : 'blue', l, 0.05, 0.02, at(-w / 2 + 0.16 + l / 2, h / 2 - 0.2 - i * 0.15, 0.07), 0.01))
  if (sent)
    for (const x of [0, 0.07]) {
      t.box('glowBlue', 0.05, 0.022, 0.02, at(w / 2 - 0.24 + x, -h / 2 + 0.1, 0.07, 0, 0, -0.8), 0.004)
      t.box('glowBlue', 0.11, 0.022, 0.02, at(w / 2 - 0.185 + x, -h / 2 + 0.125, 0.07, 0, 0, 0.9), 0.004)
    }
}
/** The V of Vineela: an open book seen from its end. */
export const mark: Maker = (t) => {
  const f = (l: P[]): P[] => l.map(([x, y]) => [(x - 24) / 21, (25 - y) / 21])
  t.slab('gold', f([[25.4, 45], [45, 13.6], [45, 5.2], [36.6, 5.2], [25.4, 23.2]]), 0.42, at(0, 0, 0, 0, -0.32), 0.045)
  t.slab('gold', f([[22.6, 45], [3, 13.6], [3, 5.2], [11.4, 5.2], [22.6, 23.2]]), 0.42, at(0, 0, 0, 0, 0.32), 0.045)
}
const letters = (k: 'A' | 'te' | 'hi', m: 'gold' | 'sky' | 'pink'): Maker => (t) => {
  t.glyph(m, k, 1.6, 0.34)
}
export const maths: Maker = (t) => {
  t.glyph('gold', 'pi', 1.25, 0.32, at(0, -0.1))
  t.glyph('sky', 'root', 0.62, 0.16, at(0.82, 0.66, -0.2, 0, -0.3))
  t.glyph('pink', 'plus', 0.42, 0.16, at(-0.86, 0.7, 0.1, 0, 0.3))
}

/** Same order as SUBJECTS in lib/content. */
export const SUBJECT_OBJECTS: Maker[] = [
  letters('A', 'gold'), maths, flask, atom, molecule, dna, globe, letters('hi', 'pink'), letters('te', 'gold'), laptop, coins, bars, calculator, cricket, palette, tabla, blocks, pencil,
]
export const glyph = (k: 'A' | 'te' | 'hi' | 'ta' | 'kn' | 'ml' | 'pi', m: 'gold' | 'chrome' | 'sky' | 'pink'): Maker => (t) => {
  t.glyph(m, k, 1.5, 0.32)
}

/** Neon rings an object stands on. */
export const pad = (c: 'glowBlue' | 'glowGold' | 'glowPink' | 'glowMint'): Maker => (t) => {
  t.ring(c, 1.0, 0.018, at(0, 0, 0, PI / 2), 90)
  t.ring('chrome', 1.16, 0.035, at(0, -0.06, 0, PI / 2), 90)
  t.ring(c, 1.34, 0.01, at(0, -0.12, 0, PI / 2), 90)
}

export const make = (matter: Matter, m: Maker, q = 1) => {
  const t = new Thing(q)
  m(t)
  return t.build(matter)
}
