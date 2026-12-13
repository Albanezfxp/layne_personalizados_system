import { ImagemProduto } from '../../products/components/ImagemProduto'
import type { LinhaCarrinho } from '../useCarrinho'
import styles from './MiniaturaItem.module.css'

/** Foto do item: o produto com a arte que o cliente montou; sem arte, o produto na cor escolhida. */
export function MiniaturaItem({ linha, classNameArte }: { linha: LinhaCarrinho; classNameArte?: string }) {
  const { naPeca, miniatura } = linha.personalizacao?.arte ?? {}
  if (naPeca) return <img className={styles.peca} src={naPeca} alt="" />
  // Itens guardados antes da foto na peça (ou se ela falhou): só o arquivo da arte.
  if (!miniatura) return <ImagemProduto produto={linha.produto} cor={linha.cor} classNameArte={classNameArte} />
  return <img className={styles.arte} src={miniatura} alt="" />
}
