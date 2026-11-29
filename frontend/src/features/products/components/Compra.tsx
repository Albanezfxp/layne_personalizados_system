import { useId, type ReactNode } from 'react'
import { CampoUnidades } from '../../../components/ui/CampoUnidades'
import { Icone } from '../../../components/ui/Icone'
import { formatarPreco } from '../../../utils/formatarPreco'
import { UNIDADES_MAX } from '../../cart/tipos'
import styles from './Compra.module.css'

interface CompraProps {
  unidades: number
  onUnidades: (unidades: number) => void
  totalCentavos: number
  onAdicionar: () => void
  /** A arte está sendo gerada e enviada: o botão avisa e fica desabilitado. */
  enviando: boolean
  desabilitado?: boolean
  /** Botão que divide a linha com o Adicionar (ex.: "Voltar" do modo fácil). */
  antes?: ReactNode
}

/** Fim do painel da página do produto: quantidade e, logo abaixo, o Adicionar com o total. */
export function Compra({ unidades, onUnidades, totalCentavos, onAdicionar, enviando, desabilitado, antes }: CompraProps) {
  const id = useId()
  return (
    <div className={styles.compra} data-tour="compra">
      <div className={styles.linha}>
        <span id={id} className={styles.rotulo}>
          Quantidade
        </span>
        <div className={styles.quantidade} role="group" aria-labelledby={id}>
          <button
            type="button"
            onClick={() => onUnidades(Math.max(1, unidades - 1))}
            disabled={unidades <= 1}
            aria-label="Diminuir quantidade"
          >
            <Icone nome="menos" tamanho={18} />
          </button>
          <CampoUnidades valor={unidades} max={UNIDADES_MAX} onChange={onUnidades} />
          <button
            type="button"
            onClick={() => onUnidades(Math.min(UNIDADES_MAX, unidades + 1))}
            disabled={unidades >= UNIDADES_MAX}
            aria-label="Aumentar quantidade"
          >
            <Icone nome="mais" tamanho={18} />
          </button>
        </div>
      </div>
      <div className={styles.acoes}>
        {antes}
        <button type="button" className={styles.adicionar} onClick={onAdicionar} disabled={desabilitado || enviando}>
          {enviando ? 'Enviando arte…' : `Adicionar · ${formatarPreco(totalCentavos)}`}
        </button>
      </div>
    </div>
  )
}
