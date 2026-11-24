import { useEffect, useState } from 'react'

interface CampoUnidadesProps {
  valor: number
  max: number
  onChange: (valor: number) => void
  rotulo?: string
}

/** Campo numérico digitável (para quantidades grandes). Aceita rascunho vazio enquanto edita. */
export function CampoUnidades({ valor, max, onChange, rotulo = 'Quantidade' }: CampoUnidadesProps) {
  const [texto, setTexto] = useState(String(valor))

  useEffect(() => {
    setTexto(String(valor))
  }, [valor])

  function confirmar() {
    const n = parseInt(texto, 10)
    const final = Number.isNaN(n) ? valor : Math.min(max, Math.max(1, n))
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
        const limpo = e.target.value.replace(/\D/g, '').slice(0, String(max).length)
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
