import { fonteDe, tamanhoElemento, type ElementoArte } from '../personalizacao'

interface ElementoSvgProps {
  elemento: ElementoArte
  /** Centro do elemento em unidades do SVG. */
  cx: number
  cy: number
  alturaArea: number
}

/** Um texto ou uma imagem da arte, já com tamanho e rotação aplicados. */
export function ElementoSvg({ elemento, cx, cy, alturaArea }: ElementoSvgProps) {
  const { w, h, fonte } = tamanhoElemento(elemento, alturaArea)
  const girar = elemento.rotacao ? `rotate(${elemento.rotacao} ${cx} ${cy})` : undefined

  if (elemento.tipo === 'imagem') {
    return (
      <image
        href={elemento.imagem.url}
        x={cx - w / 2}
        y={cy - h / 2}
        width={w}
        height={h}
        preserveAspectRatio="none"
        transform={girar}
      />
    )
  }

  const texto = elemento.texto.trim()
  if (!texto) return null
  const familia = fonteDe(elemento.fonte)
  return (
    <text
      x={cx}
      y={cy}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={fonte}
      fontWeight={familia.peso}
      fill={elemento.cor}
      transform={girar}
      style={{ fontFamily: familia.familia }}
    >
      {texto}
    </text>
  )
}
