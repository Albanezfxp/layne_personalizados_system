import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import styles from './MenuEscolha.module.css'

interface MenuEscolhaProps<T extends string> {
  /** Nome do controle (leitor de tela; no modo campo também aparece acima). */
  rotulo: string
  /** O que o botão mostra. No modo campo, o padrão é o texto da opção escolhida. */
  conteudo?: ReactNode
  opcoes: Array<[T, string]>
  atual: T
  onEscolher: (valor: T) => void
  /** Modo campo de formulário: rótulo visível, largura total, seta e mensagem de erro. */
  campo?: { obrigatorio?: boolean; erro?: string; placeholder?: string }
  /** Selo com a quantidade de itens do filtro escolhido (ex.: "Todas as fases 5"). */
  contagem?: number
  /** Ícone usado quando o menu vai para dentro da busca, no celular. */
  icone?: 'filtro' | 'cidade' | 'grupo'
  className?: string
}

const ICONES = {
  filtro: 'M4 5h16l-6 7.5V19l-4-2v-4.5z',
  cidade: 'M12 21s-6-5.4-6-10a6 6 0 0 1 12 0c0 4.6-6 10-6 10zM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  grupo: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
}

/**
 * Botão que abre uma lista curta de opções: os filtros da lista de produtos (Ordenar, exibição)
 * e, no modo `campo`, os seletores do formulário de edição.
 */
export function MenuEscolha<T extends string>({
  rotulo,
  conteudo,
  opcoes,
  atual,
  onEscolher,
  campo,
  contagem,
  icone,
  className,
}: MenuEscolhaProps<T>) {
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const gatilho = useRef<HTMLButtonElement>(null)
  const idLista = useId()
  const idRotulo = useId()
  const idValor = useId()
  const idErro = useId()

  useEffect(() => {
    if (!aberto) return
    const el = raiz.current
    const fora = (e: PointerEvent) => {
      if (!el?.contains(e.target as Node)) setAberto(false)
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setAberto(false)
      gatilho.current?.focus()
    }
    document.addEventListener('pointerdown', fora)
    el?.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      el?.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  // Medido antes de pintar, com a lista ainda presa à esquerda do botão.
  const alinhar = useCallback((el: HTMLUListElement | null) => {
    const menu = el?.parentElement
    if (!el || !menu) return
    const passa = menu.getBoundingClientRect().left + el.offsetWidth > document.documentElement.clientWidth - 8
    el.toggleAttribute('data-direita', passa)
  }, [])

  const textoAtual = opcoes.find(([valor]) => valor === atual)?.[1]
  const lista = aberto && (
    <ul ref={alinhar} id={idLista} className={styles.lista} aria-label={rotulo}>
      {opcoes.map(([valor, texto]) => (
        <li key={valor}>
          <button
            type="button"
            aria-pressed={valor === atual}
            className={styles.opcao}
            onClick={() => {
              onEscolher(valor)
              setAberto(false)
              gatilho.current?.focus()
            }}
          >
            {texto}
          </button>
        </li>
      ))}
    </ul>
  )

  if (!campo) {
    return (
      <div className={cn(styles.menu, className)} ref={raiz} data-menu>
        <button
          ref={gatilho}
          type="button"
          className={styles.gatilho}
          aria-label={rotulo}
          aria-expanded={aberto}
          aria-controls={idLista}
          data-gatilho
          data-ativo={(!conteudo && atual !== opcoes[0]?.[0]) || undefined}
          onClick={() => setAberto(!aberto)}
        >
          {icone && (
            <svg className={styles.soCompacto} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path d={ICONES[icone]} />
            </svg>
          )}
          {conteudo ? (
            conteudo
          ) : (
            // O botão tem sempre a largura da maior opção: trocar o filtro não muda o tamanho dele.
            <span className={styles.textoFixo}>
              <span>{textoAtual}</span>
              {opcoes.map(([valor, texto]) => (
                <span key={valor} className={styles.reserva} aria-hidden="true">
                  {texto}
                </span>
              ))}
            </span>
          )}
          {contagem !== undefined && <span className={styles.contagem}>{contagem}</span>}
        </button>
        {lista}
      </div>
    )
  }

  return (
    <div className={cn(styles.campo, className)}>
      <span id={idRotulo} className={styles.rotulo}>
        {rotulo}
        {campo.obrigatorio && (
          <span className={styles.obrigatorio} aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </span>
      <div className={styles.menu} ref={raiz}>
        <button
          ref={gatilho}
          type="button"
          className={cn(styles.gatilho, styles.gatilhoCampo)}
          aria-labelledby={`${idRotulo} ${idValor}`}
          aria-expanded={aberto}
          aria-controls={idLista}
          aria-invalid={campo.erro ? true : undefined}
          aria-describedby={campo.erro ? idErro : undefined}
          data-vazio={textoAtual === undefined || undefined}
          onClick={() => setAberto(!aberto)}
        >
          <span id={idValor} className={styles.valor}>
            {conteudo ?? textoAtual ?? campo.placeholder ?? 'Escolha'}
          </span>
          <svg className={styles.seta} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        {lista}
      </div>
      {campo.erro && (
        <p id={idErro} className={styles.erro} role="alert">
          {campo.erro}
        </p>
      )}
    </div>
  )
}
