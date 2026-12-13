import { useEffect, useId, useRef, useState } from 'react'
import { Icone } from '../../../components/ui/Icone'
import { cx } from '../../../utils/texto'
import { FAIXAS_PRECO } from '../catalogo'
import { OPCOES_ORDEM, type Catalogo } from '../useCatalogo'
import styles from './MenuFiltros.module.css'
import { Button } from '@/components/ui/Button'

interface MenuFiltrosProps {
  catalogo: Catalogo
  className?: string
}

/** Um só dropdown para ordenar e filtrar por preço; as escolhas valem na hora. */
export function MenuFiltros({ catalogo, className }: MenuFiltrosProps) {
  const id = useId()
  const [aberto, setAberto] = useState(false)
  const raizRef = useRef<HTMLDivElement>(null)
  const gatilhoRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aberto) return
    function fecharFora(evento: PointerEvent) {
      // No celular o menu fica aberto até a pessoa tocar de novo em "Filtros".
      if (window.matchMedia('(max-width: 767px)').matches) return
      if (!raizRef.current?.contains(evento.target as Node)) setAberto(false)
    }
    function fecharComEsc(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') return
      setAberto(false)
      gatilhoRef.current?.focus()
    }
    document.addEventListener('pointerdown', fecharFora)
    document.addEventListener('keydown', fecharComEsc)
    return () => {
      document.removeEventListener('pointerdown', fecharFora)
      document.removeEventListener('keydown', fecharComEsc)
    }
  }, [aberto])

  const faixaAtual =
    FAIXAS_PRECO.find((f) => f.min === catalogo.faixaPreco.min && f.max === catalogo.faixaPreco.max)?.id ?? 'qualquer'
  const qtdAtivos = faixaAtual === 'qualquer' ? 0 : 1
  const ordemAlterada = catalogo.ordem !== 'relevancia'

  return (
    <div ref={raizRef} className={cx(styles.raiz, className)}>
      <Button
        ref={gatilhoRef}
        variante="contorno"
        tamanho="compacto"
        onClick={() => setAberto((v) => !v)}
        aria-haspopup="true"
        aria-expanded={aberto}
        aria-controls={`${id}-painel`}
      >
        <Icone nome="filtro" tamanho={18} />
        Filtros
        {qtdAtivos > 0 && (
          <span className={styles.qtd}>
            {qtdAtivos}
            <span className="sr-only"> ativo</span>
          </span>
        )}
      </Button>

      {aberto && (
        <div id={`${id}-painel`} className={styles.painel} role="group" aria-label="Ordenar e filtrar">
          <fieldset className={styles.grupo}>
            <legend className={styles.grupoTitulo}>Ordenar por</legend>
            {OPCOES_ORDEM.map((opcao) => (
              <label key={opcao.valor} className={styles.opcao}>
                <input
                  type="radio"
                  name={`${id}-ordem`}
                  className={styles.radioOculto}
                  checked={catalogo.ordem === opcao.valor}
                  onChange={() => catalogo.definirOrdem(opcao.valor)}
                />
                <span className={styles.opcaoRotulo}>
                  {opcao.rotulo}
                  <Icone nome="check" tamanho={16} className={styles.opcaoCheck} />
                </span>
              </label>
            ))}
          </fieldset>

          <fieldset className={styles.grupo}>
            <legend className={styles.grupoTitulo}>Preço</legend>
            {FAIXAS_PRECO.map((faixa) => (
              <label key={faixa.id} className={styles.opcao}>
                <input
                  type="radio"
                  name={`${id}-preco`}
                  className={styles.radioOculto}
                  checked={faixaAtual === faixa.id}
                  onChange={() => catalogo.definirFaixaPreco({ min: faixa.min, max: faixa.max })}
                />
                <span className={styles.opcaoRotulo}>
                  {faixa.rotulo}
                  <Icone nome="check" tamanho={16} className={styles.opcaoCheck} />
                </span>
              </label>
            ))}
          </fieldset>

          {(qtdAtivos > 0 || ordemAlterada) && (
            <button
              type="button"
              className={styles.limpar}
              onClick={() => {
                catalogo.definirOrdem('relevancia')
                catalogo.definirFaixaPreco({ min: null, max: null })
              }}
            >
              Limpar
            </button>
          )}
        </div>
      )}
    </div>
  )
}
