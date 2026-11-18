type Rgb = [number, number, number]

function hexParaRgb(hex: string): Rgb {
  const limpo = hex.replace('#', '')
  const completo = limpo.length === 3 ? [...limpo].map((c) => c + c).join('') : limpo
  return [0, 2, 4].map((i) => Number.parseInt(completo.slice(i, i + 2), 16)) as Rgb
}

function rgbParaHex(rgb: Rgb): string {
  return `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
}

/** Mistura `hex` em direção a `alvo` (0 = nada, 1 = tudo). */
export function misturar(hex: string, alvo: string, peso: number): string {
  const a = hexParaRgb(hex)
  const b = hexParaRgb(alvo)
  return rgbParaHex(a.map((v, i) => v + (b[i] - v) * peso) as Rgb)
}

function luminancia(hex: string): number {
  const [r, g, b] = hexParaRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Razão de contraste WCAG entre duas cores. */
export function contraste(a: string, b: string): number {
  const [maior, menor] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (maior + 0.05) / (menor + 0.05)
}
