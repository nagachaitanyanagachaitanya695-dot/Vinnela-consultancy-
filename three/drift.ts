import * as THREE from 'three'
import type { Matter } from './matter'
import * as O from './objects'

/**
 * School things floating in the far edges of every chapter, so the flight
 * always has something passing by. Only those near the camera are drawn.
 */
export class Drift {
  readonly group = new THREE.Group()
  private items: { g: THREE.Object3D; base: THREE.Vector3; spin: THREE.Vector3; phase: number }[] = []
  constructor(matter: Matter, lite: boolean) {
    const kinds = [O.SUBJECT_OBJECTS[2], O.SUBJECT_OBJECTS[3], O.SUBJECT_OBJECTS[6], O.SUBJECT_OBJECTS[17], O.cap, O.SUBJECT_OBJECTS[1], O.SUBJECT_OBJECTS[12], O.SUBJECT_OBJECTS[9]]
    const made = kinds.map((k) => O.make(matter, k, 0.5))
    const n = lite ? 6 : 30
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < n; i++) {
      const g = made[i % made.length].clone()
      const side = i % 2 ? 1 : -1
      const base = new THREE.Vector3(side * (10 + rnd() * 10), -4 + rnd() * 10, 8 - (i / n) * 360 - rnd() * 8)
      const s = 0.45 + rnd() * 0.5
      g.scale.setScalar(s)
      g.position.copy(base)
      this.group.add(g)
      this.items.push({ g, base, spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.5), phase: rnd() * 6.28 })
    }
  }
  /** Shown only when well away from the camera, so nothing floats across the text. */
  tick(t: number, cam: THREE.Vector3) {
    for (const it of this.items) {
      const dz = cam.z - it.base.z
      const near = dz > 14 && dz < 46 && Math.hypot(it.base.x - cam.x, it.base.y - cam.y, dz) > 16
      it.g.visible = near
      if (!near) continue
      it.g.position.y = it.base.y + Math.sin(t * 0.5 + it.phase) * 0.6
      it.g.rotation.x = it.phase + t * it.spin.x
      it.g.rotation.y = it.phase + t * it.spin.y
      it.g.rotation.z = t * it.spin.z * 0.5
    }
  }
}
