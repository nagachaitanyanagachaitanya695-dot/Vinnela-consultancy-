'use client'
import { useEffect } from 'react'
import * as THREE from 'three'
import { SUBJECTS, slug } from '@/lib/content'
import { light, Matter, studio } from '@/three/matter'
import * as O from '@/three/objects'

export default function Lab() {
  useEffect(() => {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    r.setSize(560, 560)
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.toneMappingExposure = 1.2
    r.setClearColor(0, 0)
    studio(r)
    light.uFog.value.set(90, 99)
    light.uFillC.value.set('#5b9bff').multiplyScalar(0.8)
    const m = new Matter()
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50)
    const make = (i: number) => {
      const s = new THREE.Scene()
      const g = O.make(m, O.SUBJECT_OBJECTS[i], 1.4)
      g.rotation.set(0.12, [0, 1, 7, 8].includes(i) ? -0.42 : -0.35, 0)
      const box = new THREE.Box3().setFromObject(g)
      const c = box.getCenter(new THREE.Vector3())
      const z = box.getSize(new THREE.Vector3())
      g.position.sub(c)
      s.add(g)
      const d = (Math.max(z.x, z.y) * 0.56) / Math.tan((13 * Math.PI) / 180)
      cam.position.set(0, d * 0.16, d)
      cam.lookAt(0, 0, 0)
      r.render(s, cam)
      return r.domElement.toDataURL('image/png')
    }
    Object.assign(window, { make, slugs: SUBJECTS.map(slug) })
  }, [])
  return null
}
