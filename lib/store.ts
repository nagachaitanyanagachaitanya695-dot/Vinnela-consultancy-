import { useSyncExternalStore } from 'react'
import { OPENINGS, regionById, type Opening, type RegionId } from './content'

export interface State {
  keyword: string
  region: RegionId | ''
  subject: string
  /** The opening a teacher chose to apply for. */
  applying: Opening | null
  /** A subject picked on the page, to fill in on the form. */
  teach: string
  /** Which side of the form card faces the reader. */
  side: 'teacher' | 'school'
}

const initial: State = { keyword: '', region: '', subject: '', applying: null, teach: '', side: 'teacher' }
let state = initial
const subs = new Set<() => void>()

export const store = {
  get: () => state,
  set(next: Partial<State>) {
    state = { ...state, ...next }
    subs.forEach((f) => f())
  },
}

const subscribe = (f: () => void) => {
  subs.add(f)
  return () => subs.delete(f)
}

export const useStore = () => useSyncExternalStore(subscribe, store.get, () => initial)

/** Same matching the old site used: words anywhere, exact place, subject in the title. */
export function matching({ keyword, region, subject }: Pick<State, 'keyword' | 'region' | 'subject'>) {
  const q = keyword.trim().toLowerCase()
  return OPENINGS.filter((o) => {
    const hay = `${o.title} ${o.city} ${regionById(o.region).name} ${o.area}`.toLowerCase()
    return (!q || hay.includes(q)) && (!region || o.region === region) && (!subject || o.title.toLowerCase().includes(subject.toLowerCase()))
  })
}
