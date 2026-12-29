/** A registration, as the staff section shows it. */
export interface Entry {
  id: string
  kind: 'teacher' | 'school'
  name: string
  email: string
  phone: string
  subject: string
  school: string
  applying: string
  status: Status
  created_at: string
}
export const STATUSES = ['new', 'contacted', 'placed', 'closed'] as const
export type Status = (typeof STATUSES)[number]
