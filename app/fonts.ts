import localFont from 'next/font/local'

export const latin = localFont({
  src: './fonts/anek-latin-var.woff2',
  variable: '--font-latin',
  weight: '100 800',
  display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '75% 125%' }],
  fallback: ['Arial Black', 'Arial', 'sans-serif'],
  adjustFontFallback: 'Arial',
})
export const telugu = localFont({ src: './fonts/anek-telugu-sub.woff2', variable: '--font-telugu', weight: '700', display: 'swap', preload: false, adjustFontFallback: false })
export const kannada = localFont({ src: './fonts/anek-kannada-sub.woff2', variable: '--font-kannada', weight: '700', display: 'swap', preload: false, adjustFontFallback: false })
export const tamil = localFont({ src: './fonts/anek-tamil-sub.woff2', variable: '--font-tamil', weight: '700', display: 'swap', preload: false, adjustFontFallback: false })
export const malayalam = localFont({ src: './fonts/anek-malayalam-sub.woff2', variable: '--font-malayalam', weight: '700', display: 'swap', preload: false, adjustFontFallback: false })
export const devanagari = localFont({ src: './fonts/anek-devanagari-sub.woff2', variable: '--font-devanagari', weight: '700', display: 'swap', preload: false, adjustFontFallback: false })
export const hand = localFont({ src: './fonts/kalam-400.woff2', variable: '--font-hand', weight: '400', display: 'swap', preload: false, adjustFontFallback: false })

export const fontVars = [latin, telugu, kannada, tamil, malayalam, devanagari, hand].map((f) => f.variable).join(' ')
