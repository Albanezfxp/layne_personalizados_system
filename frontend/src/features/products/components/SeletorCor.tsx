import { useEffect, useId, useRef, useState } from 'react'
import type { CorProduto } from '../../../types/produto'
import { cx } from '../../../utils/texto'
import { Icone } from '../../../components/ui/Icone'
import { Swatches } from './Swatches'
import styles from './SeletorCor.module.css'

/* Paleta do menu "Mais cores": neutros, depois os matizes do mais claro ao mais escuro. */
const PALETA: Array<{ nome: string; hex: string }> = [
  { nome: 'Branco', hex: '#FFFFFF' },
  { nome: 'Cinza claro', hex: '#E4E4E4' },
  { nome: 'Cinza', hex: '#9A9A9A' },
  { nome: 'Grafite', hex: '#3D3D3D' },
  { nome: 'Preto', hex: '#111111' },
  { nome: 'Marrom', hex: '#6B4226' },
  { nome: 'Bege', hex: '#D9C3A0' },
  { nome: 'Kraft', hex: '#C49A6C' },

  { nome: 'Rosa bebê', hex: '#FAD1DC' },
  { nome: 'Rosa chiclete', hex: '#FF7FA5' },
  { nome: 'Rosa Layne', hex: '#F4274F' },
  { nome: 'Vermelho', hex: '#C4122F' },
  { nome: 'Vinho', hex: '#7A1030' },
  { nome: 'Coral', hex: '#FF6F5E' },
  { nome: 'Laranja', hex: '#FF8A00' },
  { nome: 'Pêssego', hex: '#FFB98A' },

  { nome: 'Amarelo claro', hex: '#FFEB8A' },
  { nome: 'Amarelo', hex: '#FCD00F' },
  { nome: 'Mostarda', hex: '#C99A00' },
  { nome: 'Verde limão', hex: '#B6E03A' },
  { nome: 'Verde menta', hex: '#9FE3C1' },
  { nome: 'Verde', hex: '#06AC3F' },
  { nome: 'Verde musgo', hex: '#4B6B2F' },
  { nome: 'Verde escuro', hex: '#0B4F2E' },

  { nome: 'Azul bebê', hex: '#BFE3F7' },
  { nome: 'Turquesa', hex: '#12C2C2' },
  { nome: 'Azul', hex: '#0092D9' },
  { nome: 'Azul royal', hex: '#1F4FD8' },
  { nome: 'Azul marinho', hex: '#14284B' },
  { nome: 'Lilás', hex: '#CDB8EA' },
  { nome: 'Roxo', hex: '#703A9C' },
  { nome: 'Magenta', hex: '#C2188F' },
]

interface SeletorCorProps {
  /** Nome acessível do grupo, ex.: "Cor do texto". */
  rotulo: string
  /** Cor atual (hex). */
  valor: string
  onChange: (hex: string) => void
  /** Cores de acesso rápido, sempre à vista. */
  rapidas: CorProduto[]
  className?: string
}

const igual = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** Cores de acesso rápido + menu "Mais cores" (paleta grande e cor personalizada). */
export function SeletorCor({ rotulo, valor, onChange, rapidas, className }: SeletorCorProps) {
  const id = useId()
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aberto) return
    function fora(evento: PointerEvent) {
      if (!raiz.current?.contains(evento.target as Node)) setAberto(false)
    }
    function tecla(evento: KeyboardEvent) {
      if (evento.key !== 'Escape') return
      evento.stopPropagation()
      setAberto(false)
      botao.current?.focus()
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('keydown', tecla, true)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('keydown', tecla, true)
    }
  }, [aberto])

  const rapidaAtual = rapidas.find((c) => igual(c.hex, valor))
  const naPaleta = PALETA.some((c) => igual(c.hex, valor))
  const nomeAtual = rapidaAtual?.nome ?? PALETA.find((c) => igual(c.hex, valor))?.nome ?? 'Personalizada'

  return (
    <div ref={raiz} className={cx(styles.seletor, className)}>
      <Swatches
        cores={rapidas}
        rotulo={rotulo}
        selecionada={rapidaAtual?.id}
        onSelecionar={(cor) => onChange(cor.hex)}
      />
      <button
        ref={botao}
        type="button"
        className={styles.mais}
        aria-expanded={aberto}
        aria-controls={`${id}-menu`}
        onClick={() => setAberto((a) => !a)}
      >
        <span className={styles.maisPonto} style={rapidaAtual ? undefined : { background: valor }} aria-hidden="true" />
        Mais cores
        <Icone nome="chevron-baixo" tamanho={14} className={cx(styles.seta, aberto && styles.setaAberta)} />
      </button>

      {aberto && (
        <div id={`${id}-menu`} className={styles.menu} role="group" aria-label={`${rotulo}: mais cores`}>
          <ul className={styles.grade}>
            {PALETA.map((cor) => (
              <li key={cor.hex}>
                <button
                  type="button"
                  className={styles.amostra}
                  style={{ background: cor.hex }}
                  aria-label={cor.nome}
                  aria-pressed={igual(cor.hex, valor)}
                  title={cor.nome}
                  onClick={() => {
                    onChange(cor.hex)
                    setAberto(false)
                    botao.current?.focus()
                  }}
                />
              </li>
            ))}
          </ul>
          <label className={styles.personalizada}>
            <input
              type="color"
              className={styles.entradaCor}
              value={valor.length === 7 ? valor : '#000000'}
              onChange={(e) => onChange(e.target.value.toUpperCase())}
            />
            <span className={styles.personalizadaTexto}>
              <strong>Escolher outra cor</strong>
              <span>
                {naPaleta || rapidaAtual ? nomeAtual : `${nomeAtual} · ${valor.toUpperCase()}`}
              </span>
            </span>
          </label>
        </div>
      )}
    </div>
  )
}
