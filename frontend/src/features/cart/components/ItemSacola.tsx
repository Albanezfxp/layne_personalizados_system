import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { CampoUnidades } from '../../../components/ui/CampoUnidades'
import { Icone } from '../../../components/ui/Icone'
import { Preco } from '../../../components/ui/Preco'
import { formatarPreco } from '../../../utils/formatarPreco'
import { nomeCompleto } from '../../products/catalogo'
import { MiniaturaItem } from './MiniaturaItem'
import { estiloCor } from '../../products/estiloCor'
import type { LinhaCarrinho } from '../useCarrinho'
import { UNIDADES_MAX } from '../tipos'
import styles from './ItemSacola.module.css'

interface ItemSacolaProps {
  linha: LinhaCarrinho
  /** Posição na lista: escalona as animações de entrada e de recolher. */
  indice: number
  onUnidades: (unidades: number) => void
  onRemover: () => void
}

export function ItemSacola({ linha, indice, onUnidades, onRemover }: ItemSacolaProps) {
  const { produto, cor, personalizacao, unidades, estoque } = linha
  const nome = nomeCompleto(produto)
  const maximo = Math.min(UNIDADES_MAX, estoque ?? UNIDADES_MAX)
  const faltaEstoque = estoque !== null && unidades > estoque

  return (
    <li className={styles.item} style={{ '--i': indice } as CSSProperties}>
      <Link to={`/produto/${produto.id}?cor=${cor.id}`} className={styles.foto} tabIndex={-1} aria-hidden="true">
        <MiniaturaItem linha={linha} classNameArte={styles.arte} />
      </Link>

      <div className={styles.info}>
        <h3 className={styles.nome}>
          <Link to={`/produto/${produto.id}?cor=${cor.id}`}>{nome}</Link>
        </h3>
        <p className={styles.variacao}>
          <span className={styles.pingo} style={estiloCor(cor)} aria-hidden="true" />
          {cor.nome}
          {linha.variacao && ` · ${linha.variacao}`}
          <span className={styles.preco}>· {formatarPreco(produto.precoCentavos)} un.</span>
        </p>

        {!personalizacao && produto.personalizavel && <p className={styles.liso}>Sem personalização</p>}

        {faltaEstoque && (
          <p className={styles.semEstoque} role="alert">
            {estoque === 0
              ? 'Esta cor esgotou. Remova o item ou escolha outra cor.'
              : `Só temos ${estoque} ${estoque === 1 ? 'unidade' : 'unidades'} desta cor. Diminua a quantidade.`}
          </p>
        )}
        {!faltaEstoque && estoque !== null && estoque > 0 && estoque <= 5 && (
          <p className={styles.poucas}>
            Últimas {estoque} {estoque === 1 ? 'unidade' : 'unidades'}
          </p>
        )}

        {personalizacao && (
          <ul className={styles.detalhes} aria-label="Personalização">
            {personalizacao.resumo && (
              <li>
                <Icone nome="lapis" tamanho={14} />
                Personalizado {personalizacao.resumo}
              </li>
            )}
            {personalizacao.observacoes && (
              <li className={styles.observacao}>
                <Icone nome="mensagem" tamanho={14} />
                <span>“{personalizacao.observacoes}”</span>
              </li>
            )}
          </ul>
        )}
      </div>

      <div className={styles.acoes}>
        <div className={styles.quantidade} role="group" aria-label={`Quantidade de ${nome}`}>
          <button
            type="button"
            onClick={() => onUnidades(unidades - 1)}
            disabled={unidades <= 1}
            aria-label="Diminuir quantidade"
          >
            <Icone nome="menos" tamanho={18} />
          </button>
          <CampoUnidades valor={unidades} max={Math.max(1, maximo)} onChange={onUnidades} rotulo={`Quantidade de ${nome}`} />
          <button
            type="button"
            onClick={() => onUnidades(unidades + 1)}
            disabled={unidades >= maximo}
            aria-label="Aumentar quantidade"
          >
            <Icone nome="mais" tamanho={18} />
          </button>
        </div>
        <p className={styles.total}>
          <Preco centavos={linha.totalCentavos} />
        </p>
        <button type="button" className={styles.remover} data-remover onClick={onRemover} aria-label={`Remover ${nome} da sacola`}>
          <Icone nome="lixeira" tamanho={18} />
        </button>
      </div>
    </li>
  )
}
