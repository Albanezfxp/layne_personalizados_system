import type { CSSProperties } from 'react'
import { Icone } from '../../../components/ui/Icone'
import type { CategoriaId, CorProduto, Produto } from '../../../types/produto'
import { Preco } from '../../../components/ui/Preco'
import { cx } from '../../../utils/texto'
import { categoriaDe, rotuloQuantidade } from '../catalogo'
import { ImagemProduto } from './ImagemProduto'
import styles from './SecaoAcessorios.module.css'
import { Button } from '@/components/ui/Button'

interface Bloco {
  categoria: CategoriaId
  texto: string
  botao: string
}

const BLOCOS: Bloco[] = [
  {
    categoria: 'capinhas',
    texto: 'Silicone aveludado, transparente anti-impacto e com cordão, do iPhone ao Galaxy.',
    botao: 'Ver capinhas',
  },
  {
    categoria: 'carregadores',
    texto: 'Turbo de tomada, duplo e por indução, com o cabo que combina com o seu aparelho.',
    botao: 'Ver carregadores',
  },
]

interface Peca {
  produto: Produto
  cor: CorProduto
}

/** Três fotos em leque, como cópias espalhadas na mesa: um produto (ou cor) diferente em cada. */
function pecasDoLeque(produtos: Produto[]): Peca[] {
  const pecas: Peca[] = []
  for (const produto of produtos) {
    for (const cor of produto.cores) {
      if (pecas.some((p) => p.produto.arte === produto.arte && p.cor.id === cor.id)) continue
      pecas.push({ produto, cor })
      break
    }
  }
  // Poucos produtos: completa com outras cores do primeiro.
  const primeiro = produtos[0]
  for (const cor of primeiro?.cores ?? []) {
    if (pecas.length >= 3) break
    if (!pecas.some((p) => p.produto.id === primeiro.id && p.cor.id === cor.id)) pecas.push({ produto: primeiro, cor })
  }
  return pecas.slice(0, 3)
}

interface SecaoAcessoriosProps {
  produtos: Produto[]
  onVerCategoria: (categoria: CategoriaId) => void
}

/** Vitrine dos acessórios de celular (itens prontos, sem personalização) abaixo da grade principal. */
export function SecaoAcessorios({ produtos, onVerCategoria }: SecaoAcessoriosProps) {
  const blocos = BLOCOS.map((bloco) => {
    const daCategoria = produtos.filter((p) => p.categoria === bloco.categoria)
    return {
      ...bloco,
      produtos: daCategoria,
      pecas: pecasDoLeque(daCategoria),
      aPartirDe: Math.min(...daCategoria.map((p) => p.precoCentavos)),
    }
  }).filter((b) => b.produtos.length > 0)

  if (blocos.length === 0) return null

  return (
    <section className={styles.secao} aria-labelledby="titulo-acessorios">
      <div className={styles.topo}>
        <h2 id="titulo-acessorios" className={styles.titulo}>
          Para o seu celular
        </h2>
        <p className={styles.lead}>Pronta entrega, sem personalização e sem espera de produção: escolheu, pagou, é seu.</p>
      </div>

      <ul className={styles.blocos}>
        {blocos.map((bloco) => {
          const categoria = categoriaDe(bloco.categoria)
          const idTitulo = `bloco-${bloco.categoria}`
          return (
            <li key={bloco.categoria} className={cx(styles.bloco, 'papel-reticulado')}>
              <div className={styles.leque} aria-hidden="true">
                {bloco.pecas.map((peca, i) => (
                  <span key={`${peca.produto.id}-${peca.cor.id}`} className={styles.peca} style={{ '--i': i - 1 } as CSSProperties}>
                    <ImagemProduto produto={peca.produto} cor={peca.cor} />
                  </span>
                ))}
              </div>
              <div className={styles.texto}>
                <h3 id={idTitulo} className={styles.nome}>
                  {categoria.nome}
                </h3>
                <p className={styles.descricao}>{bloco.texto}</p>
                <p className={styles.meta}>
                  <span>{rotuloQuantidade(bloco.produtos.length)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    a partir de{' '}
                    <strong>
                      <Preco centavos={bloco.aPartirDe} />
                    </strong>
                  </span>
                </p>
                <Button
                  variante="secundario" tamanho="compacto"
                  onClick={() => onVerCategoria(bloco.categoria)}
                  aria-describedby={idTitulo}
                >
                  {bloco.botao}
                  <Icone nome="seta-direita" tamanho={18} />
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
