import { Fragment, type CSSProperties } from 'react'

type Vars = CSSProperties & Record<`--${string}`, string | number>

interface Props {
  as?: 'h1' | 'h2' | 'h3' | 'p'
  text: string
  /** Letters for the big moments, words everywhere else. */
  by?: 'word' | 'letter'
  className?: string
  id?: string
  /** Play at once instead of waiting to be scrolled to. */
  now?: boolean
}

/** Every letter starts from its own place, the same on server and client. */
const scatter = (i: number): Vars => {
  const r = (k: number) => {
    const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453
    return v - Math.floor(v) - 0.5
  }
  return { '--i': i, '--x': `${(r(1) * 5).toFixed(2)}em`, '--y': `${(r(2) * 3.4 + 0.6).toFixed(2)}em`, '--r': `${Math.round(r(3) * 220)}deg` }
}

/** Lettering that flies together in 3D. Plain text without scripts or with reduced motion. */
export function Rise({ as: Tag = 'h2', text, by = 'word', className = '', id, now }: Props) {
  let n = 0
  const words = text.split(' ').map((w, k) => (
    <Fragment key={k}>
      {k > 0 && ' '}
      <span className="rw">
        {by === 'word' ? (
          <span className="ri" style={{ '--i': n++ } as Vars}>
            {w}
          </span>
        ) : (
          [...w].map((c, j) => (
            <span className="ri" key={j} style={scatter(n++)}>
              {c}
            </span>
          ))
        )}
      </span>
    </Fragment>
  ))
  return (
    <Tag className={`rise ${by} ${className}`} id={id} data-in={now ? 'yes' : ''}>
      {by === 'letter' ? (
        <>
          <span className="sr">{text}</span>
          <span aria-hidden>{words}</span>
        </>
      ) : (
        words
      )}
    </Tag>
  )
}
