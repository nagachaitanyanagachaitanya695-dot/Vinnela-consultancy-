/** The V of Vineela: an open book seen from the end. */
export function Mark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" aria-hidden focusable="false">
      <path d="M25.2 45 45 13.6V5.2h-8.4L25.2 23.2z" fill="currentColor" />
      <path d="M22.8 45 3 13.6V5.2h8.4l11.4 18z" fill="currentColor" opacity=".72" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="logo">
      <Mark />
      <span className="logo-name">
        Vineela <small>Teaching Careers</small>
      </span>
    </span>
  )
}
