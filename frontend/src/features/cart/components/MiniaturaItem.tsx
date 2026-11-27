import { ImagemProduto } from '../../products/components/ImagemProduto'
import type { LinhaCarrinho } from '../useCarrinho'
import styles from './MiniaturaItem.module.css'

/** Foto do item: a arte que o cliente montou, quando existe; senão o produto na cor escolhida. */
export function MiniaturaItem({ linha, classNameArte }: { linha: LinhaCarrinho; classNameArte?: string }) {
  const miniatura = linha.personalizacao?.arte?.miniatura
  if (!miniatura) return <ImagemProduto produto={linha.produto} cor={linha.cor} classNameArte={classNameArte} />
  return <img className={styles.arte} src={miniatura} alt="" />
}
