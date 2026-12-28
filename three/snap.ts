import * as THREE from 'three'
import { Matter, studio } from './matter'
import { SUBJECT_OBJECTS, make } from './objects'

/**
 * Pictures of the subject objects for the opening cards, drawn once in the
 * visitor's browser with one small offscreen renderer, then reused.
 */
let kit: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; matter: Matter; canvas: HTMLCanvasElement } | null = null
const done = new Map<number, Promise<string>>()
let queue: Promise<unknown> = Promise.resolve()
const SIZE = 360

function setup() {
  const canvas = document.createElement('canvas')
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' })
  r.setPixelRatio(1)
  r.setSize(SIZE, SIZE, false)
  r.setClearColor(0x000000, 0)
  r.toneMapping = THREE.ACESFilmicToneMapping
  r.toneMappingExposure = 1.12
  const scene = new THREE.Scene()
  scene.environment = studio(r)
  const key = new THREE.DirectionalLight('#dfe8ff', 1.7)
  key.position.set(-6, 9, 8)
  const fill = new THREE.DirectionalLight('#ffffff', 0.7)
  fill.position.set(7, 2, 5)
  scene.add(key, fill)
  return { r, scene, cam: new THREE.PerspectiveCamera(30, 1, 0.1, 100), matter: new Matter(), canvas }
}

function draw(i: number) {
  kit ??= setup()
  const { r, scene, cam, matter, canvas } = kit
  const g = make(matter, SUBJECT_OBJECTS[i], 0.8)
  g.rotation.set(0.2, -0.6, 0)
  scene.add(g)
  const box = new THREE.Box3().setFromObject(g)
  g.position.sub(box.getCenter(new THREE.Vector3()))
  const radius = box.getBoundingSphere(new THREE.Sphere()).radius
  cam.position.set(0, radius * 0.22, (radius / Math.sin(THREE.MathUtils.degToRad(15))) * 1.06)
  cam.lookAt(0, 0, 0)
  r.render(scene, cam)
  const url = canvas.toDataURL('image/webp', 0.86)
  scene.remove(g)
  g.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
  return url
}

const idle = () => new Promise<void>((res) => ('requestIdleCallback' in window ? requestIdleCallback(() => res(), { timeout: 600 }) : setTimeout(res, 60)))

/** A picture of subject `i`, as a data URL; '' if WebGL is missing. */
export function snap(i: number): Promise<string> {
  let p = done.get(i)
  if (!p) {
    p = queue.then(idle).then(() => {
      try {
        return draw(i)
      } catch {
        return ''
      }
    })
    queue = p
    done.set(i, p)
  }
  return p
}
