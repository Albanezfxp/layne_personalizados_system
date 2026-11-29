import { memo } from 'react'
import { formatarPreco } from '../../../utils/formatarPreco'
import { ImagemProduto } from '../../products/components/ImagemProduto'
import { produtoDoItem } from '../produtoDoItem'
import type { ProdutoVendido } from '../tipos'
import styles from './ProdutosMaisVendidos.module.css'

const Miniatura = memo(function Miniatura({ nome }: { nome: string }) {
  const original = produtoDoItem({ productName: nome, variantName: null })
  return (
    <span className={styles.miniatura} aria-hidden="true">
      {original && <ImagemProduto produto={original.produto} cor={original.cor} classNameArte={styles.desenho} />}
    </span>
  )
})

export const ProdutosMaisVendidos = memo(function ProdutosMaisVendidos({ produtos }: { produtos: ProdutoVendido[] }) {
  return (
    <article className={styles.card}>
      <div className={styles.titulos}>
        <h2 className={styles.titulo} id="titulo-mais-vendidos">
          Produtos mais vendidos
        </h2>
        <p className={styles.descricao}>Unidades em pedidos pagos no período</p>
      </div>

      {produtos.length === 0 ? (
        <p className={styles.vazio}>Nenhum produto vendido no período.</p>
      ) : (
        <ol className={styles.lista} aria-labelledby="titulo-mais-vendidos">
          {produtos.map((p, i) => (
            <li key={p.nome} className={styles.item}>
              <span className={styles.posicao} aria-hidden="true">
                {i + 1}
              </span>
              <Miniatura nome={p.nome} />
              <span className={styles.textos}>
                <span className={styles.nome}>{p.nome}</span>
                <span className={styles.valor}>{formatarPreco(p.valorCentavos)}</span>
              </span>
              <span className={styles.quantidade}>{p.quantidade} un.</span>
            </li>
          ))}
        </ol>
      )}
    </article>
  )
})
