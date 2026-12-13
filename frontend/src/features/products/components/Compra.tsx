import { useId, useState, type ReactNode } from 'react'
import { CampoUnidades } from '../../../components/ui/CampoUnidades'
import { Icone } from '../../../components/ui/Icone'
import { formatarPreco } from '../../../utils/formatarPreco'
import { mensagemEstoqueInsuficiente } from '../../cart/estoque'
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
  /** Unidades disponíveis da cor escolhida (sem valor = sem controle de estoque). */
  estoque?: number | null
  /** Botão que divide a linha com o Adicionar (ex.: "Voltar" do modo fácil). */
  antes?: ReactNode
}

/** Fim do painel da página do produto: quantidade e, logo abaixo, o Adicionar com o total. */
export function Compra({ unidades, onUnidades, totalCentavos, onAdicionar, enviando, desabilitado, estoque = null, antes }: CompraProps) {
  const id = useId()
  const esgotado = estoque === 0
  const maximo = Math.min(UNIDADES_MAX, estoque ?? UNIDADES_MAX)
  // Quantidade que o cliente tentou passar do estoque (digitando ou no "+"): vira o aviso abaixo.
  const [tentou, setTentou] = useState<number | null>(null)
  const avisoExcesso = tentou !== null && estoque !== null && !esgotado ? mensagemEstoqueInsuficiente(tentou, estoque) : null
  function mudarUnidades(n: number) {
    setTentou(null)
    onUnidades(n)
  }
  return (
    <div className={styles.compra} data-tour="compra">
      <div className={styles.linha}>
        <span id={id} className={styles.rotulo}>
          Quantidade
        </span>
        <div className={styles.quantidade} role="group" aria-labelledby={id}>
          <button
            type="button"
            onClick={() => mudarUnidades(Math.max(1, unidades - 1))}
            disabled={unidades <= 1}
            aria-label="Diminuir quantidade"
          >
            <Icone nome="menos" tamanho={18} />
          </button>
          <CampoUnidades valor={unidades} max={Math.max(1, maximo)} onChange={mudarUnidades} aoExceder={setTentou} />
          <button
            type="button"
            onClick={() => (unidades >= maximo ? setTentou(unidades + 1) : mudarUnidades(unidades + 1))}
            disabled={esgotado || unidades >= UNIDADES_MAX}
            aria-label="Aumentar quantidade"
          >
            <Icone nome="mais" tamanho={18} />
          </button>
        </div>
      </div>
      {esgotado && (
        <p className={styles.esgotado} role="status">
          Esta cor esgotou. Escolha outra cor para comprar.
        </p>
      )}
      {avisoExcesso && (
        <p className={styles.esgotado} role="alert">
          {avisoExcesso}
        </p>
      )}
      {!esgotado && !avisoExcesso && estoque !== null && estoque <= 5 && (
        <p className={styles.poucas}>
          Últimas {estoque} {estoque === 1 ? 'unidade' : 'unidades'} desta cor
        </p>
      )}
      <div className={styles.acoes}>
        {antes}
        <button
          type="button"
          className={styles.adicionar}
          onClick={onAdicionar}
          disabled={desabilitado || enviando || esgotado}
        >
          {esgotado ? 'Esgotado' : enviando ? 'Enviando arte…' : `Adicionar · ${formatarPreco(totalCentavos)}`}
        </button>
      </div>
    </div>
  )
}
