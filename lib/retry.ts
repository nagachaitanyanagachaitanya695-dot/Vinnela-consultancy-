export interface Retry {
  tries?: number
  /** First wait in milliseconds. It doubles after every try. */
  base?: number
  max?: number
  /** Only errors worth another try. */
  when?: (e: unknown) => boolean
  /** A wait the other side asked for, in milliseconds. */
  asked?: (e: unknown) => number | undefined
}

/** Tries again with longer and longer waits, a little random so that many visitors do not return at the same moment. */
export async function retry<T>(work: (n: number) => Promise<T>, { tries = 4, base = 200, max = 5000, when = () => true, asked }: Retry = {}): Promise<T> {
  for (let n = 1; ; n++) {
    try {
      return await work(n)
    } catch (e) {
      if (n >= tries || !when(e)) throw e
      const told = asked?.(e)
      const wait = told ? told * (1 + Math.random() / 2) : Math.random() * Math.min(max, base * 2 ** n)
      await new Promise((r) => setTimeout(r, Math.min(max, wait)))
    }
  }
}
