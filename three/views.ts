export type V3 = [number, number, number]
/** Fractions of the screen: left, top, right, bottom. */
export type Rect = [number, number, number, number]

/** Where each chapter sits along the flight, going away from the reader. */
export const Z = { hero: 0, map: -46, ring: -92, room: -138, path: -204, form: -250, globe: -296, end: -342 }

export interface View {
  target: V3
  az: number
  el: number
  /** Half width and height that must fit in the rectangle. */
  half: [number, number]
  desk: Rect
  mob: Rect
  mobTarget?: V3
  mobHalf?: [number, number]
  /** Which dust shape belongs here. */
  dust: number
  /** Background, and the two dust colours. */
  bg: string
  a: string
  b: string
}

export type ViewName = 'void' | 'hero' | 'states' | 'subjects' | 'teachers' | 'schools' | 'process' | 'register' | 'about' | 'contact' | 'end'

export const ORDER: ViewName[] = ['void', 'hero', 'states', 'subjects', 'teachers', 'schools', 'process', 'register', 'about', 'contact', 'end']

const full: Rect = [0, 0, 1, 1]
export const VIEWS: Record<ViewName, View> = {
  void: { target: [0, 1.4, 0], az: 0, el: 0, half: [8.2, 4.4], desk: full, mob: full, mobHalf: [6.9, 4], dust: 1, bg: '#02030a', a: '#ffb63a', b: '#3f7bff' },
  hero: { target: [0.2, 1.15, 0], az: -9, el: 13, half: [6.5, 3.9], desk: full, mob: [0, 0.44, 1, 0.79], mobTarget: [3.3, 1.2, 0], mobHalf: [3.05, 2.45], dust: 2, bg: '#040a22', a: '#ffc24d', b: '#5b9bff' },
  states: { target: [0.2, 0, Z.map + 0.2], az: -12, el: 40, half: [5.7, 5.9], desk: [0.42, 0.03, 0.98, 0.8], mob: [0, 0.18, 1, 0.62], mobHalf: [5.3, 5.6], dust: 3, bg: '#04102a', a: '#38d5ff', b: '#3f7bff' },
  subjects: { target: [0, 0.15, Z.ring + 8], az: 0, el: 7, half: [3.6, 1.95], desk: [0.2, 0.16, 0.8, 0.8], mob: [0, 0.22, 1, 0.64], mobHalf: [1.7, 1.75], dust: 4, bg: '#080a2a', a: '#b06bff', b: '#ff5c9d' },
  teachers: { target: [0, 2.7, Z.room], az: 0, el: 3, half: [3.9, 3.5], desk: [0.42, 0, 1, 1], mob: [0, 0.04, 1, 0.52], mobHalf: [3.2, 3.2], dust: 5, bg: '#050a20', a: '#ffc24d', b: '#ff8a3d' },
  schools: { target: [-0.2, 2.7, Z.room - 17], az: 6, el: 5, half: [4.9, 2.9], desk: [0, 0, 0.64, 1], mob: [0, 0.04, 1, 0.5], mobHalf: [3.7, 2.7], dust: 5, bg: '#070a1c', a: '#ffd98a', b: '#8fb7ff' },
  process: { target: [0, 0.75, Z.path], az: 0, el: 15, half: [4.9, 2.7], desk: [0.08, 0.27, 0.92, 0.77], mob: [0, 0.16, 1, 0.6], mobHalf: [1.8, 2], dust: 6, bg: '#041226', a: '#4df0c0', b: '#4f86ff' },
  register: { target: [0, 0, Z.form], az: 0, el: 24, half: [6, 4], desk: full, mob: full, mobHalf: [3.6, 4], dust: 7, bg: '#050a26', a: '#7ea6ff', b: '#ffc24d' },
  about: { target: [0, 0, Z.globe], az: 8, el: 10, half: [4.5, 4.1], desk: [0.42, 0, 1, 1], mob: [0, 0.03, 1, 0.43], mobHalf: [4.1, 3.9], dust: 8, bg: '#041128', a: '#4fe3ff', b: '#ffc24d' },
  contact: { target: [15, 0.1, Z.globe + 7], az: -14, el: 8, half: [2.3, 1.95], desk: [0.46, 0.08, 1, 0.94], mob: [0, 0.03, 1, 0.35], mobHalf: [1.7, 1.62], dust: 8, bg: '#04131f', a: '#37e08a', b: '#ffc24d' },
  end: { target: [0, 1.6, Z.end], az: 0, el: 0, half: [7.6, 3.6], desk: [0, 0.02, 1, 0.62], mob: [0, 0.02, 1, 0.27], mobHalf: [8.4, 3.2], dust: 9, bg: '#040818', a: '#ffffff', b: '#5b9bff' },
}

/** The five stops of the process, relative to its chapter. */
export const STOPS: V3[] = [
  [-9, 0, 1.2],
  [-4.5, 0.5, -1.4],
  [0, 0, 1.2],
  [4.5, 0.5, -1.4],
  [9, 0, 1.2],
]
/** The heart of the machine in the hero. The flight to the map goes straight through it. */
export const CORE: V3 = [3.3, 1.2, 0]

/** Height of the studio floor in each chapter. */
export const FLOORS: Record<ViewName, number> = { void: -1.22, hero: -1.22, states: -2.2, subjects: -1.36, teachers: -0.33, schools: -0.33, process: -1.42, register: -4.3, about: -4.6, contact: -4.6, end: -3.4 }
/** How much of the floor and the studio light is seen, and how much chalk dust is in the air. */
export const STUDIO: Record<ViewName, [floor: number, light: number, dust: number]> = {
  void: [0, 0, 1], hero: [1, 1, -0.02], states: [1, 1, 0.45], subjects: [1, 1, 0.16], teachers: [1, 0.8, 0.5], schools: [0, 0, 0.6], process: [1, 1, 0.2], register: [1, 1, 0.14], about: [1, 1, 0.7], contact: [1, 1, 0.25], end: [0, 1, 1],
}
