import logoLayne from '../../assets/images/logo-layne.webp'

/*
 * A imagem (662 x 362) tem muito respiro branco. O recorte é feito pelo viewBox do SVG,
 * sem esticar nem recolorir a logo:
 * - compacta: pingos + gota + "Layne" (cabeçalhos, onde o slogan ficaria ilegível)
 * - completa: com "Personalizados" e o slogan "Imprimindo ideias"
 */
const RECORTES = {
  compacta: { x: 22, y: 86, largura: 576, altura: 158 },
  completa: { x: 22, y: 86, largura: 576, altura: 228 },
} as const

interface LogoProps {
  variante?: keyof typeof RECORTES
  className?: string
}

export function Logo({ variante = 'compacta', className }: LogoProps) {
  const r = RECORTES[variante]
  return (
    <svg
      className={className}
      viewBox={`${r.x} ${r.y} ${r.largura} ${r.altura}`}
      style={{ aspectRatio: `${r.largura} / ${r.altura}` }}
      role="img"
      aria-label="Layne Personalizados"
    >
      <image href={logoLayne} x="0" y="0" width="662" height="362" />
    </svg>
  )
}
