import { useState } from 'react'
import { Icone } from '../../../components/ui/Icone'
import { MarcasDeImpressao } from '../../../components/ui/MarcasDeImpressao'
import { Preco } from '../../../components/ui/Preco'
import type { CorProduto, Produto } from '../../../types/produto'
import { cx } from '../../../utils/texto'
import { ROTULO_DESTAQUE, nomeCompleto } from '../catalogo'
import { ImagemProduto } from './ImagemProduto'
import { Swatches } from './Swatches'
import styles from './CartaoProduto.module.css'
import { Button } from '@/components/ui/Button'

interface CartaoProdutoProps {
  produto: Produto
  /** Cores marcadas no filtro: o card já abre mostrando a variação que bate com elas. */
  coresFiltro: string[]
  onPersonalizar: (produto: Produto, cor: CorProduto) => void
  onAdicionar: (produto: Produto, cor: CorProduto) => void
}

/** Cores visíveis no card; o resto vira "+N" e fica para a página do produto. */
const MAX_CORES = 5

/*
 * Peça da folha de montagem: em repouso a grade fica limpa; com o ponteiro ou o foco,
 * a peça ganha marcas de corte em volta da imagem ("marcada para corte").
 */
export function CartaoProduto({ produto, coresFiltro, onPersonalizar, onAdicionar }: CartaoProdutoProps) {
  // A escolha da pessoa vence o filtro; sem escolha, o card acompanha o filtro de cor.
  const [corEscolhida, setCorEscolhida] = useState<CorProduto | null>(null)
  const cor = corEscolhida ?? produto.cores.find((c) => coresFiltro.includes(c.id)) ?? produto.cores[0]

  const idNome = `produto-${produto.id}`
  const nome = nomeCompleto(produto)

  return (
    <li className={styles.item}>
      <article className={styles.card} aria-labelledby={idNome}>
        <div className={styles.peca}>
          <div className={cx(styles.midia, 'papel-reticulado')}>
            {produto.destaque && (
              <span className={styles.selo} data-tipo={produto.destaque}>
                {ROTULO_DESTAQUE[produto.destaque]}
              </span>
            )}
            {/* Atalho para o mouse/toque: o botão de ação abaixo é o equivalente acessível. */}
            <button
              type="button"
              className={styles.areaClique}
              onClick={() => onPersonalizar(produto, cor)}
              tabIndex={-1}
              aria-hidden="true"
            >
              <ImagemProduto produto={produto} cor={cor} classNameArte={styles.arte} />
            </button>
          </div>
          <MarcasDeImpressao className={styles.marcas} />
        </div>

        <div className={styles.info}>
          <h3 id={idNome} className={styles.nome}>
            {produto.nome} {produto.capacidade && <span className={styles.capacidade}>{produto.capacidade}</span>}
          </h3>
          <div className={styles.linhaPreco}>
            <p className={styles.preco}>
              <Preco centavos={produto.precoCentavos} />
            </p>
            {/* Personalizado não vai direto ao carrinho: a arte precisa ser criada antes. Com variação, a escolha é na página. */}
            {!produto.personalizavel && !produto.variacao && (
              <Button
                variante="contorno" tamanho="icone"
                onClick={() => onAdicionar(produto, cor)}
                aria-label={`Adicionar ${nome}, cor ${cor.nome.toLowerCase()}, ao carrinho`}
                title="Adicionar ao carrinho"
              >
                <Icone nome="sacola" />
              </Button>
            )}
          </div>
          <Swatches
            cores={produto.cores}
            rotulo={`Cor de ${nome}`}
            selecionada={cor.id}
            onSelecionar={produto.cores.length > 1 ? setCorEscolhida : undefined}
            max={MAX_CORES}
            className={styles.swatches}
          />
          <div className={styles.acoes}>
            {produto.personalizavel ? (
              <Button
                variante="contorno" tamanho="compacto" bloco className={cx(styles.acao, styles.acaoPersonalizar)}
                onClick={() => onPersonalizar(produto, cor)}
              >
                <Icone nome="lapis" tamanho={18} className={styles.acaoIcone} />
                Personalizar<span className="sr-only"> {nome}</span>
              </Button>
            ) : (
              <Button
                variante="contorno" tamanho="compacto" bloco className={styles.acao}
                onClick={() => onPersonalizar(produto, cor)}
              >
                Ver detalhes
                <span className="sr-only"> de {nome}</span>
              </Button>
            )}
          </div>
        </div>
      </article>
    </li>
  )
}
