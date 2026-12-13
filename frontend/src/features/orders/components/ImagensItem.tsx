import { useMemo, useState } from 'react'
import { Icone } from '@/components/ui/Icone'
import type { CorProduto, Produto, TipoArte } from '../../../types/produto'
import { pecaGenerica, produtoDoItem } from '../../admin/produtoDoItem'
import { useUrlArte } from '../../admin/useUrlArte'
import { AREAS } from '../../products/areasImpressao'
import { nomeCompleto } from '../../products/catalogo'
import { useCatalogoVivo } from '../../products/catalogoVivo'
import { ImagemProduto } from '../../products/components/ImagemProduto'
import { CORES } from '../../products/mock/produtos'
import type { ItemPedido } from '../tipos'
import styles from './ImagensItem.module.css'

/**
 * Produto e cor do item: primeiro o catálogo do banco (nome que a Layne editou), depois o fixo e,
 * para o que saiu do catálogo, a silhueta (a do design, se houver; senão, pelo nome).
 */
function usePecaDoItem(item: ItemPedido): { produto: Produto; cor: CorProduto } | null {
  const { produtos } = useCatalogoVivo()
  const { productName, variantName } = item
  const doDesign = (item.customization?.designJson as { produto?: unknown } | null | undefined)?.produto

  return useMemo(() => {
    const nomeCor = variantName?.split(' / ')[0]
    const corPeloNome = Object.values<CorProduto>(CORES).find((c) => c.nome === nomeCor)
    const vivo = produtos.find((p) => nomeCompleto(p) === productName)
    if (vivo) return { produto: vivo, cor: vivo.cores.find((c) => c.nome === nomeCor) ?? corPeloNome ?? vivo.cores[0] }

    const fixo = produtoDoItem({ productName, variantName })
    if (fixo?.produto.sku) return fixo
    if (typeof doDesign !== 'string' || !Object.hasOwn(AREAS, doDesign)) return fixo
    const cor = corPeloNome ?? CORES.branco
    return { produto: pecaGenerica(productName, doDesign as TipoArte, cor), cor }
  }, [produtos, productName, variantName, doDesign])
}

/** Miniaturas de um item do pedido: o produto base, na cor escolhida, e o arquivo da arte. */
export function ImagensItem({ item }: { item: ItemPedido }) {
  const c = item.customization
  // Só o preview: a arte em alta fica na Fila de produção, único lugar com download.
  const previewId = c?.files.find((f) => f.type === 'PREVIEW')?.id
  const { ref, url, falhou } = useUrlArte(previewId)
  const [quebrada, setQuebrada] = useState<string | null>(null)
  const arteUrl = url && url !== quebrada ? url : null
  const arteFalhou = falhou || (url !== null && url === quebrada)
  const peca = usePecaDoItem(item)

  return (
    <div ref={ref} className={styles.imagens}>
      <figure className={styles.figura}>
        {peca ? (
          <div
            className={styles.quadro}
            role="img"
            aria-label={`${item.productName}${item.variantName ? `, ${item.variantName}` : ''}`}
          >
            <ImagemProduto produto={peca.produto} cor={peca.cor} classNameArte={styles.desenho} />
          </div>
        ) : (
          <div className={styles.quadro}>
            <Icone nome="imagem" tamanho={20} />
            <span className={styles.vazio}>Sem imagem</span>
          </div>
        )}
        <figcaption className={styles.rotulo}>Produto</figcaption>
      </figure>

      {c && (
        <figure className={styles.figura}>
          <div className={styles.quadro}>
            {arteUrl ? (
              <img
                className={styles.arte}
                src={arteUrl}
                alt={`Arte de ${item.productName}`}
                onError={() => setQuebrada(arteUrl)}
              />
            ) : (
              <>
                <Icone nome="imagem" tamanho={20} />
                <span className={styles.vazio}>
                  {arteFalhou ? 'Arte indisponível' : previewId ? 'Carregando' : (c.text ?? 'Sem arte')}
                </span>
              </>
            )}
          </div>
          <figcaption className={styles.rotulo}>Arte</figcaption>
        </figure>
      )}
    </div>
  )
}
