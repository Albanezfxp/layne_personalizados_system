import { useEffect, useState } from 'react'

interface CampoUnidadesProps {
  valor: number
  max: number
  onChange: (valor: number) => void
  rotulo?: string
  /** Chamado quando o valor digitado passa do máximo (que então é aplicado no lugar). */
  aoExceder?: (digitado: number) => void
}

/** Campo numérico digitável (para quantidades grandes). Aceita rascunho vazio enquanto edita. */
export function CampoUnidades({ valor, max, onChange, rotulo = 'Quantidade', aoExceder }: CampoUnidadesProps) {
  const [texto, setTexto] = useState(String(valor))

  useEffect(() => {
    setTexto(String(valor))
  }, [valor])

  function confirmar() {
    const n = parseInt(texto, 10)
    const final = Number.isNaN(n) ? valor : Math.min(max, Math.max(1, n))
    if (!Number.isNaN(n) && n > max) aoExceder?.(n)
    setTexto(String(final))
    if (final !== valor) onChange(final)
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      aria-label={rotulo}
      value={texto}
      size={Math.max(2, texto.length)}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        // Deixa digitar até 4 dígitos: um valor acima do máximo vira o máximo ao sair do campo.
        const limpo = e.target.value.replace(/\D/g, '').slice(0, 4)
        setTexto(limpo)
        const n = parseInt(limpo, 10)
        if (!Number.isNaN(n) && n >= 1 && n <= max && n !== valor) onChange(n)
      }}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}
