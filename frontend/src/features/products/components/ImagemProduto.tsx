import { memo, type CSSProperties } from 'react'
import type { CorProduto, Produto, TipoArte } from '../../../types/produto'
import { misturar } from '../../../utils/cor'
import { cx } from '../../../utils/texto'
import { fotosDaCor, type Tomada } from '../fotos'
import { ProdutoArte } from './ProdutoArte'
import styles from './ImagemProduto.module.css'

/*
 * Imagem do produto em qualquer lugar da loja (card, sacola, galeria):
 * - item pronto com foto real: a foto, preenchendo o quadro (object-fit: cover);
 * - item pronto sem foto: foto simulada (estúdio + ilustração) no mesmo enquadramento;
 * - personalizado: a ilustração vetorial, que também é o template do editor.
 */

/** Onde a "câmera" foca na tomada de detalhe, por silhueta. */
const FOCO_DETALHE: Partial<Record<TipoArte, string>> = {
  capinha: '40% 22%',
  carregador: '50% 30%',
  'carregador-inducao': '50% 72%',
  caixa: '50% 34%',
}

interface FotoSimuladaProps {
  tipo: TipoArte
  cor: CorProduto
  tomada?: Tomada
  className?: string
}

/** Simula uma foto de estúdio: fundo infinito, luz suave, grão e a ilustração no lugar do produto. */
export function FotoSimulada({ tipo, cor, tomada = 'frente', className }: FotoSimuladaProps) {
  const estilo = {
    '--parede': misturar(cor.hex, '#EFE9E3', 0.84),
    '--mesa': misturar(cor.hex, '#D8CDC1', 0.78),
    '--foco': FOCO_DETALHE[tipo] ?? '50% 50%',
  } as CSSProperties
  return (
    <span className={cx(styles.quadro, styles.simulada, className)} data-tomada={tomada} style={estilo} aria-hidden="true">
      {/* A retícula fica atrás do produto: texturiza parede e mesa, nunca a mercadoria */}
      <span className={styles.grao} />
      <ProdutoArte tipo={tipo} cor={cor} className={styles.arte} />
    </span>
  )
}

interface ImagemProdutoProps {
  produto: Produto
  cor: CorProduto
  /** Classe da ilustração vetorial (personalizados), ex.: largura dentro do card. */
  classNameArte?: string
  /** Classe do quadro da foto (real ou simulada). */
  className?: string
  /** Texto alternativo; vazio quando o nome do produto já está ao lado. */
  alt?: string
  prioridade?: boolean
}

/* Memorizada: passe `produto` e `cor` como objetos estáveis (do catálogo ou de `produtoDoItem`). */
export const ImagemProduto = memo(function ImagemProduto({
  produto,
  cor,
  classNameArte,
  className,
  alt = '',
  prioridade = false,
}: ImagemProdutoProps) {
  const foto = fotosDaCor(produto, cor)[0]
  if (foto) {
    return (
      <img
        className={cx(styles.quadro, styles.foto, className)}
        src={foto.src}
        alt={alt}
        loading={prioridade ? 'eager' : 'lazy'}
        decoding="async"
      />
    )
  }
  if (!produto.personalizavel) return <FotoSimulada tipo={produto.arte} cor={cor} className={className} />
  return <ProdutoArte tipo={produto.arte} cor={cor} impressao={produto.impressao} className={classNameArte} />
})
