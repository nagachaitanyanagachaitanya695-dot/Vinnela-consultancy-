/**
 * Everything the client may want to change lives here: openings, contact
 * details, subjects and the words on the page.
 */

export type RegionId = 'telangana' | 'andhra-pradesh' | 'karnataka' | 'tamil-nadu' | 'kerala' | 'puducherry'

export interface Region {
  id: RegionId
  name: string
  /** A greeting in the local script, its language code and how it sounds. */
  hello: string
  lang: 'te' | 'kn' | 'ta' | 'ml'
  sounds: string
  /** Matches the colour of the region on the 3D map. */
  color: string
}

export const REGIONS: Region[] = [
  { id: 'telangana', name: 'Telangana', hello: 'నమస్కారం', lang: 'te', sounds: 'Namaskaram', color: '#ff5c9d' },
  { id: 'andhra-pradesh', name: 'Andhra Pradesh', hello: 'శుభోదయం', lang: 'te', sounds: 'Shubhodayam', color: '#ffc24d' },
  { id: 'karnataka', name: 'Karnataka', hello: 'ನಮಸ್ಕಾರ', lang: 'kn', sounds: 'Namaskara', color: '#ff7a45' },
  { id: 'tamil-nadu', name: 'Tamil Nadu', hello: 'வணக்கம்', lang: 'ta', sounds: 'Vanakkam', color: '#35e0a0' },
  { id: 'kerala', name: 'Kerala', hello: 'നമസ്കാരം', lang: 'ml', sounds: 'Namaskaram', color: '#a6e84a' },
  { id: 'puducherry', name: 'Puducherry', hello: 'வணக்கம்', lang: 'ta', sounds: 'Vanakkam', color: '#ffffff' },
]

export interface Opening {
  id: string
  title: string
  city: string
  region: RegionId
  area: string
}

/** Add, remove or edit openings here. The cards, counts and filters follow. */
export const OPENINGS: Opening[] = [
  { id: 'english-hyderabad', title: 'English Teacher', city: 'Hyderabad', region: 'telangana', area: 'Language & Literature' },
  { id: 'mathematics-bengaluru', title: 'Mathematics Teacher', city: 'Bengaluru', region: 'karnataka', area: 'STEM & Numeracy' },
  { id: 'primary-chennai', title: 'Primary Teacher', city: 'Chennai', region: 'tamil-nadu', area: 'Foundational Learning' },
]

export const SUBJECTS = [
  'English',
  'Mathematics',
  'Science',
  'Physics',
  'Chemistry',
  'Biology',
  'Social Science',
  'Hindi',
  'Telugu',
  'Computer Science',
  'Commerce',
  'Economics',
  'Accountancy',
  'Physical Education',
  'Art & Craft',
  'Music',
  'Pre-Primary',
  'Primary',
] as const

export const STEPS = [
  { title: 'School shares', text: 'Schools share their teaching requirements with Vineela.' },
  { title: 'Vineela lists', text: 'Relevant opportunities are listed for teachers to discover.' },
  { title: 'Teacher applies', text: 'Teachers explore and apply for roles that fit their path.' },
  { title: 'School selects', text: 'Schools review applications and select their teacher.' },
  { title: 'Teacher joins', text: 'The teacher joins the school and begins their next chapter.' },
]

export const CONTACT = {
  email: 'vineela744@gmail.com',
  phones: ['7075325773', '7386775773'],
  /** The number that receives the WhatsApp messages. */
  whatsapp: '7075325773',
  place: 'Guntur, Andhra Pradesh, India',
}

export const SITE = {
  name: 'Vineela Teaching Careers',
  title: 'Vineela Teaching Careers | Teaching Opportunities Across South India',
  description: 'Connect with meaningful teaching opportunities across South India through Vineela Teaching Careers.',
  url: 'https://vineela-psi.vercel.app',
}

export const NAV = [
  { href: '#opportunities', label: 'Opportunities' },
  { href: '#states', label: 'States' },
  { href: '#for-teachers', label: 'For teachers' },
  { href: '#for-schools', label: 'For schools' },
  { href: '#about', label: 'About' },
  { href: '#contact', label: 'Contact' },
]

/** The subject an opening belongs to, for its picture. */
export const subjectOf = (o: Opening) => {
  const i = SUBJECTS.findIndex((s) => o.title.toLowerCase().startsWith(s.toLowerCase()))
  return i < 0 ? SUBJECTS.length - 1 : i
}
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-')
export const regionById = (id: RegionId) => REGIONS.find((r) => r.id === id)!
export const openingsIn = (id: RegionId) => OPENINGS.filter((o) => o.region === id).length
export const openingsFor = (subject: string) => OPENINGS.filter((o) => o.title.toLowerCase().includes(subject.toLowerCase())).length
export const plural = (n: number) => `${n} ${n === 1 ? 'opening' : 'openings'}`
/** Opens the chat with Vineela, with the message already typed. */
export const chatLink = (text = 'Hello Vineela Teaching Careers, I found your website and I would like to know more about teaching opportunities.') =>
  `https://wa.me/91${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`
export const phoneText = (p: string) => `+91 ${p.slice(0, 5)} ${p.slice(5)}`
