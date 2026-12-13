import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CabecalhoLoja } from '../../components/layout/CabecalhoLoja'
import { RodapeLoja } from '../../components/layout/RodapeLoja'
import { AvisoFlutuante } from '../../components/ui/AvisoFlutuante'
import { CampoUnidades } from '../../components/ui/CampoUnidades'
import { Icone, type NomeIcone } from '../../components/ui/Icone'
import { Preco } from '../../components/ui/Preco'
import { UNIDADES_MAX } from '../../features/cart/tipos'
import { ROTULO_DESTAQUE, categoriaDe, nomeCompleto } from '../../features/products/catalogo'
import { GaleriaProduto } from '../../features/products/components/GaleriaProduto'
import { ImagemProduto } from '../../features/products/components/ImagemProduto'
import { CartaoProduto } from '../../features/products/components/CartaoProduto'
import { estiloCor } from '../../features/products/estiloCor'
import { corInicial, useCatalogoVivo } from '../../features/products/catalogoVivo'
import { useCarrinhoDemo } from '../../features/products/useCarrinhoDemo'
import type { CategoriaId, CorProduto, Produto } from '../../types/produto'
import { formatarPreco } from '../../utils/formatarPreco'
import { cx } from '../../utils/texto'
import styles from './ProdutoProntoPage.module.css'
import { Button } from '@/components/ui/Button'

/*
 * Página dos produtos prontos (sem personalização): carregadores, capinhas, embalagens.
 * Pensada para fotos reais (galeria que amplia em tela cheia ao clicar); enquanto não há foto cadastrada,
 * a galeria mostra fotos simuladas no mesmo enquadramento.
 */

/** Categoria que completa a compra (aparece em "Combina com"). */
const COMPLEMENTO: Partial<Record<CategoriaId, CategoriaId>> = {
  capinhas: 'carregadores',
  carregadores: 'capinhas',
  embalagens: 'canecas',
}

const GARANTIAS: Array<{ icone: NomeIcone; texto: string }> = [
  { icone: 'check', texto: 'Pronta entrega' },
  { icone: 'cartao', texto: 'Pix ou cartão' },
  { icone: 'caminhao', texto: 'Envio ou retirada' },
]

function relacionados(produto: Produto, produtos: Produto[]): Produto[] {
  const complemento = COMPLEMENTO[produto.categoria]
  const mesmaCategoria = produtos.filter((p) => p.categoria === produto.categoria && p.id !== produto.id)
  const outros = complemento ? produtos.filter((p) => p.categoria === complemento) : []
  return [...mesmaCategoria, ...outros].slice(0, 4)
}

/** Vitrine de personalizados abaixo da compra: mais vendidos primeiro. */
function maisVendidosPersonalizaveis(produtos: Produto[]): Produto[] {
  const peso = (p: Produto) => (p.destaque === 'mais-vendido' ? 0 : p.destaque === 'novo' ? 1 : 2)
  return produtos.filter((p) => p.personalizavel)
    .sort((a, b) => peso(a) - peso(b))
    .slice(0, 4)
}

export function PaginaProdutoPronto({ produto }: { produto: Produto }) {
  const [params] = useSearchParams()
  const carrinho = useCarrinhoDemo()
  const navigate = useNavigate()
  const [corEscolhida, setCorEscolhida] = useState(() => params.get('cor'))
  const cor = produto.cores.find((c) => c.id === corEscolhida) ?? corInicial(produto)
  const [variacao, setVariacao] = useState<string | null>(null)
  const [erroVariacao, setErroVariacao] = useState(false)
  const [unidades, setUnidades] = useState(1)
  const grupoVariacao = useRef<HTMLFieldSetElement>(null)

  const nome = nomeCompleto(produto)
  const categoria = categoriaDe(produto.categoria)
  const { produtos } = useCatalogoVivo()
  const lista = relacionados(produto, produtos)
  const personalizaveis = maisVendidosPersonalizaveis(produtos)
  const idVariacao = 'variacao-produto'
  const ehCelular = produto.variacao?.nome.toLowerCase().includes('celular') ?? false

  function escolherCor(nova: CorProduto) {
    setCorEscolhida(nova.id)
  }

  function escolherVariacao(opcao: string) {
    setVariacao(opcao)
    setErroVariacao(false)
  }

  function adicionar() {
    if (produto.variacao && !variacao) {
      setErroVariacao(true)
      const grupo = grupoVariacao.current
      grupo?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      grupo?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true })
      return
    }
    carrinho.adicionarAoCarrinho(produto, cor, unidades, undefined, undefined, variacao ?? undefined)
  }

  return (
    <div className={styles.pagina}>
      <title>{`${nome} · Layne Personalizados`}</title>

      <CabecalhoLoja quantidadeCarrinho={carrinho.quantidade} onAbrirCarrinho={carrinho.abrirCarrinho} />

      <main className={styles.principal}>
        <nav aria-label="Você está em" className={styles.trilha}>
          <Link to="/catalogo">Catálogo</Link>
          <Icone nome="chevron-direita" tamanho={14} />
          <Link to={`/catalogo?categoria=${produto.categoria}`}>{categoria.nome}</Link>
        </nav>

        <div className={styles.topo}>
          {/* ---------- Fotos ---------- */}
          <section className={styles.fotos} aria-label="Fotos do produto">
            <GaleriaProduto
              produto={produto}
              cor={cor}
              nome={nome}
              sobreposicao={
                <div className={styles.selos}>
                  <span className={styles.selo} data-tipo="pronta">
                    <Icone nome="check" tamanho={14} />
                    Pronta entrega
                  </span>
                  {produto.destaque && (
                    <span className={styles.selo} data-tipo={produto.destaque}>
                      {ROTULO_DESTAQUE[produto.destaque]}
                    </span>
                  )}
                </div>
              }
            />
          </section>

          {/* ---------- Compra ---------- */}
          <section className={styles.info} aria-labelledby="nome-produto">
            <h1 id="nome-produto" className={styles.nome}>
              {nome}
            </h1>
            <p className={styles.descricao}>{produto.descricao}</p>
            <p className={styles.preco}>
              <Preco centavos={produto.precoCentavos} />
              <small>no Pix ou no cartão</small>
            </p>
            <p className={styles.codigo}>Código {produto.sku}</p>


            <fieldset className={styles.grupo}>
              <legend className={styles.rotulo}>
                Cor <span className={styles.rotuloValor}>{cor.nome}</span>
              </legend>
              <div className={styles.cores}>
                {produto.cores.map((c) => (
                  <label key={c.id} className={styles.cor} title={c.nome}>
                    <input
                      type="radio"
                      name="cor-produto"
                      className={styles.radio}
                      checked={c.id === cor.id}
                      onChange={() => escolherCor(c)}
                      // Clicar na cor já marcada também conta como escolha: o estoque que chegar depois não a troca.
                      onClick={() => escolherCor(c)}
                    />
                    <span
                      className={cx(styles.corPonto, c.translucida && styles.corTranslucida)}
                      style={estiloCor(c)}
                      aria-hidden="true"
                    />
                    <span className="sr-only">{c.nome}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {produto.variacao && (
              <fieldset
                ref={grupoVariacao}
                className={styles.grupo}
                data-erro={erroVariacao || undefined}
                aria-describedby={erroVariacao ? `${idVariacao}-erro` : ehCelular ? `${idVariacao}-ajuda` : undefined}
              >
                <legend className={styles.rotulo}>
                  {produto.variacao.nome}{' '}
                  <span className={styles.rotuloValor}>{variacao ?? 'escolha uma opção'}</span>
                </legend>
                <div className={styles.opcoes}>
                  {produto.variacao.opcoes.map((opcao) => (
                    <label key={opcao} className={styles.opcao}>
                      <input
                        type="radio"
                        name={idVariacao}
                        className={styles.radio}
                        checked={variacao === opcao}
                        onChange={() => escolherVariacao(opcao)}
                      />
                      <span className={styles.opcaoTexto}>{opcao}</span>
                    </label>
                  ))}
                </div>
                {erroVariacao ? (
                  <p id={`${idVariacao}-erro`} role="alert" className={styles.erro}>
                    Escolha o {produto.variacao.nome.toLowerCase()} para continuar.
                  </p>
                ) : (
                  ehCelular && (
                    <p id={`${idVariacao}-ajuda`} className={styles.ajuda}>
                      Não sabe o modelo? No iPhone: Ajustes › Geral › Sobre. No Android: Configurações › Sobre o
                      telefone.
                    </p>
                  )
                )}
              </fieldset>
            )}

            <div className={styles.compra}>
              <div className={styles.quantidade} role="group" aria-label="Quantidade">
                <button
                  type="button"
                  onClick={() => setUnidades((u) => Math.max(1, u - 1))}
                  disabled={unidades <= 1}
                  aria-label="Diminuir quantidade"
                >
                  <Icone nome="menos" tamanho={18} />
                </button>
                <CampoUnidades valor={unidades} max={UNIDADES_MAX} onChange={setUnidades} />
                <button
                  type="button"
                  onClick={() => setUnidades((u) => Math.min(UNIDADES_MAX, u + 1))}
                  disabled={unidades >= UNIDADES_MAX}
                  aria-label="Aumentar quantidade"
                >
                  <Icone nome="mais" tamanho={18} />
                </button>
              </div>
              <Button className={styles.adicionar} onClick={adicionar}>
                <Icone nome="sacola" tamanho={18} />
                Adicionar · {formatarPreco(produto.precoCentavos * unidades)}
              </Button>
            </div>

            <ul className={styles.garantias}>
              {GARANTIAS.map((g) => (
                <li key={g.texto}>
                  <Icone nome={g.icone} tamanho={18} />
                  {g.texto}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* ---------- Personalizados (foco da loja) ---------- */}
        {personalizaveis.length > 0 && (
          <section className={styles.personalize} aria-labelledby="personalize">
            <div className={styles.personalizeTopo}>
              <div>
                <h2 id="personalize" className={styles.personalizeTitulo}>
                  E que tal um com o seu nome?
                </h2>
                <p className={styles.personalizeLead}>
                  Canecas, copos e xícaras com o seu nome, a sua foto ou a sua logo, criados aqui mesmo no site.
                </p>
              </div>
              <Button to="/catalogo" variante="contorno" tamanho="compacto" className={styles.verTodos}>
                Ver todos
                <Icone nome="seta-direita" tamanho={18} />
              </Button>
            </div>
            <ul className={styles.grade}>
              {personalizaveis.map((p) => (
                <CartaoProduto
                  key={p.id}
                  produto={p}
                  onPersonalizar={(item, c) => navigate(`/produto/${item.id}?cor=${c.id}`)}
                  onAdicionar={(item, c) => carrinho.adicionarAoCarrinho(item, c)}
                />
              ))}
            </ul>
          </section>
        )}

        {/* ---------- Combina com ---------- */}
        {lista.length > 0 && (
          <section className={styles.combina} aria-labelledby="combina-com">
            <h2 id="combina-com" className={styles.secaoTitulo}>
              Combina com
            </h2>
            <ul className={styles.trilho}>
              {lista.map((p) => (
                <li key={p.id}>
                  <Link to={`/produto/${p.id}`} className={styles.mini}>
                    <span className={styles.miniArte}>
                      <ImagemProduto produto={p} cor={p.cores[0]} classNameArte={styles.miniSvg} />
                    </span>
                    <span className={styles.miniNome}>{nomeCompleto(p)}</span>
                    <span className={styles.miniPreco}>
                      <Preco centavos={p.precoCentavos} />
                    </span>
                    {p.personalizavel && <span className={styles.miniTag}>Personalizável</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

      </main>

      <RodapeLoja className={styles.rodape} />
      <AvisoFlutuante aviso={carrinho.aviso} />
    </div>
  )
}
