import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import { CabecalhoLoja } from "../../components/layout/CabecalhoLoja";
import { AvisoFlutuante } from "../../components/ui/AvisoFlutuante";
import { Icone } from "../../components/ui/Icone";
import {
  useCarrinho,
  type LinhaCarrinho,
} from "../../features/cart/useCarrinho";
import { EtapasCheckout } from "../../features/cart/components/EtapasCheckout";
import { ItemSacola } from "../../features/cart/components/ItemSacola";
import {
  ArteExpiradaError,
  enviarPedido,
} from "../../features/cart/enviarPedido";
import {
  DADOS_CHECKOUT_VAZIOS,
  type DadosCheckout,
} from "../../features/cart/tipos";
import {
  ORDEM_CAMPOS,
  validarCampo,
  validarTudo,
  type CampoCheckout,
  type ErrosCheckout,
} from "../../features/cart/validacao";
import { nomeCompleto } from "../../features/products/catalogo";
import {
  PedidoConfirmado,
  type ReciboPedido,
} from "../../features/cart/components/PedidoConfirmado";
import { WaveTransition } from "../../components/ui/WaveTransition";
import { ImagemProduto } from "../../features/products/components/ImagemProduto";
import { useAviso } from "../../features/products/useCarrinhoDemo";
import { formatarPreco } from "../../utils/formatarPreco";
import { cx } from "../../utils/texto";
import styles from "./CarrinhoPage.module.css";
import { Button } from "@/components/ui/Button";

/*
 * Sacola + checkout numa página só, em duas fases:
 *   1. "sacola": a pessoa revisa itens, quantidades e a arte de cada um e confirma.
 *   2. "checkout": a lista se recolhe numa faixa compacta (no desktop, migra para o resumo)
 *      e as etapas de dados, entrega e pagamento entram com a animação do fio de tinta.
 *
 * Sem backend ainda: o carrinho fica no localStorage e o envio do pedido é demonstração.
 */

type Fase = "sacola" | "checkout";

const CHAVE_DADOS = "layne:checkout:v1";

function lerDados(): DadosCheckout {
  try {
    const bruto = window.sessionStorage.getItem(CHAVE_DADOS);
    return bruto
      ? {
          ...DADOS_CHECKOUT_VAZIOS,
          ...(JSON.parse(bruto) as Partial<DadosCheckout>),
        }
      : DADOS_CHECKOUT_VAZIOS;
  } catch {
    return DADOS_CHECKOUT_VAZIOS;
  }
}

function plural(n: number, singular: string, pluralizado: string) {
  return `${n} ${n === 1 ? singular : pluralizado}`;
}

export default function CarrinhoPage() {
  const carrinho = useCarrinho();
  const { linhas, quantidade, subtotalCentavos } = carrinho;
  const { aviso, avisar } = useAviso();

  const [fase, setFase] = useState<Fase>("sacola");
  const [dados, setDados] = useState<DadosCheckout>(lerDados);
  const [erros, setErros] = useState<ErrosCheckout>({});
  const [enviando, setEnviando] = useState(false);
  const [recibo, setRecibo] = useState<ReciboPedido | null>(null);
  const botaoFinalizar = useRef<HTMLButtonElement>(null);
  // A sacola só é esvaziada quando a onda termina: até lá a tela do checkout ainda precisa dos itens.
  const limparPendente = useRef(false);
  const limparRef = useRef(carrinho.limpar);
  useEffect(() => {
    limparRef.current = carrinho.limpar;
  });
  useEffect(
    () => () => {
      if (limparPendente.current) limparRef.current();
    },
    [],
  );
  const checkout = fase === "checkout" && linhas.length > 0;
  const vazia = linhas.length === 0;

  // Dados do formulário sobrevivem a um recarregamento ou a uma ida ao produto para editar a arte.
  useEffect(() => {
    try {
      window.sessionStorage.setItem(CHAVE_DADOS, JSON.stringify(dados));
    } catch {
      // sem armazenamento: segue só na memória
    }
  }, [dados]);

  // Ref com os dados mais recentes: várias alterações seguidas (ex.: o CEP preenchendo o endereço) se acumulam.
  const dadosRef = useRef(dados);
  const alterarCampo = useCallback(
    <C extends CampoCheckout>(campo: C, valor: DadosCheckout[C]) => {
      const novo = { ...dadosRef.current, [campo]: valor };
      dadosRef.current = novo;
      setDados(novo);
      setErros((e) => {
        // Trocou para retirada: os erros de endereço deixam de valer.
        if (campo === "entrega") {
          const limpo = { ...e };
          for (const c of [
            "cep",
            "rua",
            "numero",
            "bairro",
            "cidade",
            "uf",
          ] as const)
            delete limpo[c];
          return limpo;
        }
        // Corrigiu um campo com erro: revalida na hora para o aviso sumir assim que ficar certo.
        if (!e[campo]) return e;
        return { ...e, [campo]: validarCampo(campo, novo) ?? undefined };
      });
    },
    [],
  );

  function sairDoCampo(campo: CampoCheckout) {
    // No blur só aponta erro de campo já preenchido; vazio só reclama ao finalizar.
    if (!String(dados[campo]).trim()) return;
    setErros((e) => ({
      ...e,
      [campo]: validarCampo(campo, dados) ?? undefined,
    }));
  }

  /* ---------- Fases ---------- */

  const tituloEtapa = useRef<number | null>(null);
  useEffect(
    () => () => window.clearTimeout(tituloEtapa.current ?? undefined),
    [],
  );

  function confirmarSacola() {
    setFase("checkout");
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Leva o foco ao título da primeira etapa depois da coreografia (sem abrir o teclado no celular).
    tituloEtapa.current = window.setTimeout(() => {
      document.getElementById("etapa-dados")?.focus({ preventScroll: true });
    }, 900);
  }

  function editarSacola() {
    setFase("sacola");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function removerLinha(linha: LinhaCarrinho, posicao: number) {
    carrinho.remover(linha.id);
    avisar(`${nomeCompleto(linha.produto)} saiu da sacola.`, {
      rotulo: "Desfazer",
      executar: () => carrinho.restaurar(linha, posicao),
    });
  }

  function finalizar(evento: FormEvent) {
    evento.preventDefault();
    const encontrados = validarTudo(dados);
    setErros(encontrados);
    const primeiro = ORDEM_CAMPOS.find((c) => encontrados[c]);
    if (primeiro) {
      const campo = document.querySelector<HTMLInputElement>(
        `[data-campo="${primeiro}"]`,
      );
      campo?.focus();
      campo?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setEnviando(true);
    if (dados.pagamento === "PIX") {
      // Por ora o Pix só registra o pedido (pagamento PENDENTE); a cobrança entra com o gateway.
      enviarPedido(dados, linhas, subtotalCentavos)
        .then((criado) => {
          limparPendente.current = true;
          setRecibo({
            pedido: criado,
            linhas,
            totalCentavos: subtotalCentavos,
            dados,
          });
          window.scrollTo({ top: 0, behavior: "smooth" });
        })
        .catch((erro: unknown) =>
          avisar(
            erro instanceof ArteExpiradaError
              ? erro.message
              : "Não foi possível enviar o pedido agora. Tente novamente em instantes.",
          ),
        )
        .finally(() => setEnviando(false));
      return;
    }
    // TODO(pagamento): cartão pelo Mercado Pago.
    window.setTimeout(() => {
      setEnviando(false);
      avisar(
        "Pedido revisado! O pagamento com cartão pelo Mercado Pago entra na próxima etapa do projeto.",
      );
    }, 900);
  }

  /* ---------- Valores ---------- */

  const retirada = dados.entrega === "RETIRADA";
  const textoFrete = !checkout
    ? "Na próxima etapa"
    : retirada
      ? "Grátis"
      : "A calcular";
  // Frete de entrega ainda sem regra (zonas da Layne a definir): o total mostra só os produtos.
  const totalCentavos = subtotalCentavos;
  const rotuloItens = plural(quantidade, "item", "itens");

  return (
    <div
      className={cx(
        styles.pagina,
        checkout && styles.emCheckout,
        !vazia && !checkout && styles.comBarra,
      )}
    >
      <title>
        {checkout
          ? "Finalizar pedido · Layne Personalizados"
          : "Sacola · Layne Personalizados"}
      </title>
      <a href="#conteudo" className="pular-conteudo">
        Pular para o conteúdo
      </a>

      <CabecalhoLoja
        quantidadeCarrinho={quantidade}
        onAbrirCarrinho={
          checkout ? editarSacola : () => window.scrollTo({ top: 0 })
        }
      />

      <main id="conteudo" className={styles.principal}>
        <WaveTransition
          revealed={recibo !== null}
          type="center"
          palette="colorful"
          source={botaoFinalizar}
          revealedContent={recibo && <PedidoConfirmado recibo={recibo} />}
          onFinish={(revelada) => {
            if (!revelada) return;
            limparPendente.current = false;
            carrinho.limpar();
            document
              .getElementById("pedido-realizado")
              ?.focus({ preventScroll: true });
          }}
        >
          <div className={styles.topo}>
            <div key={fase} className={styles.tituloBloco}>
              <p className={styles.passo} aria-hidden="true">
                <span>{checkout ? "02" : "01"}</span> / 02
              </p>
              <h1 className={styles.titulo}>
                {checkout ? "Finalizar pedido" : "Sua sacola"}
              </h1>
            </div>
            {checkout ? (
              <button
                type="button"
                className={styles.voltar}
                onClick={editarSacola}
              >
                <Icone nome="seta-esquerda" tamanho={18} />
                Editar sacola
              </button>
            ) : (
              <Link to="/catalogo" className={styles.voltar}>
                <Icone nome="seta-esquerda" tamanho={18} />
                Continuar comprando
              </Link>
            )}
          </div>

          {vazia ? (
            <SacolaVazia />
          ) : (
            <div className={styles.grade}>
              <div className={styles.coluna}>
                {/* Lista completa: recolhe (altura + itens escalonados) ao confirmar. */}
                <section
                  className={cx(
                    styles.sacola,
                    checkout && styles.sacolaRecolhida,
                  )}
                  aria-label="Itens da sacola"
                  inert={checkout}
                >
                  <div className={styles.sacolaInterna}>
                    <ul className={styles.lista}>
                      {linhas.map((linha, i) => (
                        <ItemSacola
                          key={linha.id}
                          linha={linha}
                          indice={i}
                          onUnidades={(u) =>
                            carrinho.alterarUnidades(linha.id, u)
                          }
                          onRemover={() => removerLinha(linha, i)}
                        />
                      ))}
                    </ul>
                  </div>
                </section>

                {checkout && (
                  <>
                    <FaixaSacola
                      linhas={linhas}
                      rotuloItens={rotuloItens}
                      totalCentavos={totalCentavos}
                      onEditar={editarSacola}
                    />
                    <form
                      className={styles.formulario}
                      onSubmit={finalizar}
                      noValidate
                      aria-label="Dados do pedido"
                    >
                      <EtapasCheckout
                        dados={dados}
                        erros={erros}
                        onCampo={alterarCampo}
                        onSair={sairDoCampo}
                        textoFrete="A calcular"
                        rodape={
                          <div className={styles.rodapeForm}>
                            <div className={styles.totalForm}>
                              <span>Total</span>
                              <strong>{formatarPreco(totalCentavos)}</strong>
                            </div>
                            <Button
                              ref={botaoFinalizar}
                              type="submit"
                              bloco
                              className={styles.finalizar}
                              disabled={enviando}
                            >
                              {enviando
                                ? "Enviando pedido…"
                                : dados.pagamento === "PIX"
                                  ? "Finalizar pedido"
                                  : "Finalizar e pagar com cartão"}
                              {!enviando && (
                                <Icone nome="seta-direita" tamanho={18} />
                              )}
                            </Button>
                            <p className={styles.letraMiuda}>
                              {retirada
                                ? "Você recebe o número do pedido e o link de acompanhamento por e-mail."
                                : "O frete de entrega é confirmado pela Layne antes do pagamento."}
                            </p>
                          </div>
                        }
                      />
                    </form>
                  </>
                )}
              </div>

              <aside className={styles.resumo} aria-label="Resumo do pedido">
                <h2 className={styles.resumoTitulo}>Resumo</h2>

                {checkout && (
                  <ul
                    className={styles.miniLista}
                    aria-label="Itens confirmados"
                  >
                    {linhas.map((linha, i) => (
                      <li key={linha.id} style={{ "--i": i } as CSSProperties}>
                        <span className={styles.miniFoto}>
                          <ImagemProduto
                            produto={linha.produto}
                            cor={linha.cor}
                          />
                          <span className={styles.miniQtd}>
                            {linha.unidades}
                          </span>
                        </span>
                        <span className={styles.miniNome}>
                          {nomeCompleto(linha.produto)}
                          <small>
                            {linha.cor.nome}
                            {linha.variacao && ` · ${linha.variacao}`}
                            {linha.personalizacao && " · personalizado"}
                          </small>
                        </span>
                        <span className={styles.miniPreco}>
                          {formatarPreco(linha.totalCentavos)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                <dl className={styles.valores}>
                  <div>
                    <dt>Produtos ({rotuloItens})</dt>
                    <dd>{formatarPreco(subtotalCentavos)}</dd>
                  </div>
                  <div>
                    <dt>Entrega</dt>
                    <dd key={textoFrete} className={styles.valorTroca}>
                      {textoFrete}
                    </dd>
                  </div>
                  <div className={styles.total}>
                    <dt>Total</dt>
                    <dd>{formatarPreco(totalCentavos)}</dd>
                  </div>
                </dl>

                {!checkout && (
                  <Button
                    bloco
                    className={styles.confirmarDesktop}
                    onClick={confirmarSacola}
                  >
                    Confirmar sacola
                    <Icone nome="seta-direita" tamanho={18} />
                  </Button>
                )}

                <ul className={styles.garantias}>
                  <li>
                    <Icone nome="pix" tamanho={18} />
                    Pagamento por Pix ou cartão
                  </li>
                  <li>
                    <Icone nome="aprovar" tamanho={18} />
                    Acompanhe a produção por link e e-mail
                  </li>
                </ul>
              </aside>
            </div>
          )}
        </WaveTransition>
      </main>

      {/* Barra fixa do celular (fase sacola): total sempre à vista + confirmar. */}
      {!vazia && !checkout && (
        <div className={styles.barra}>
          <div className={styles.barraTotal}>
            <span>Total · {rotuloItens}</span>
            <strong>{formatarPreco(totalCentavos)}</strong>
          </div>
          <Button onClick={confirmarSacola}>
            Confirmar
            <Icone nome="seta-direita" tamanho={18} />
          </Button>
        </div>
      )}

      <AvisoFlutuante aviso={aviso} />
    </div>
  );
}

/* ---------- Faixa da sacola confirmada (celular e tablet) ---------- */

interface FaixaSacolaProps {
  linhas: LinhaCarrinho[];
  rotuloItens: string;
  totalCentavos: number;
  onEditar: () => void;
}

/** Os itens "caem" na faixa: miniaturas empilhadas + total, com atalho para editar. */
function FaixaSacola({
  linhas,
  rotuloItens,
  totalCentavos,
  onEditar,
}: FaixaSacolaProps) {
  const visiveis = linhas.slice(0, 4);
  const resto = linhas.length - visiveis.length;
  return (
    <div className={styles.faixa}>
      <span className={styles.pilha} aria-hidden="true">
        {visiveis.map((linha, i) => (
          <span
            key={linha.id}
            className={styles.pilhaItem}
            style={{ "--i": i } as CSSProperties}
          >
            <ImagemProduto produto={linha.produto} cor={linha.cor} />
          </span>
        ))}
        {resto > 0 && (
          <span
            className={cx(styles.pilhaItem, styles.pilhaResto)}
            style={{ "--i": visiveis.length } as CSSProperties}
          >
            +{resto}
          </span>
        )}
      </span>
      <span className={styles.faixaTexto}>
        <span className={styles.faixaRotulo}>
          <Icone nome="check" tamanho={14} />
          Sacola confirmada
        </span>
        <span className={styles.faixaValor}>
          {rotuloItens} · {formatarPreco(totalCentavos)}
        </span>
      </span>
      <button type="button" className={styles.faixaEditar} onClick={onEditar}>
        Editar
      </button>
    </div>
  );
}

function SacolaVazia() {
  return (
    <section className={styles.vazia} aria-labelledby="sacola-vazia">
      <svg
        className={styles.vaziaGota}
        viewBox="0 0 24 32"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M12 1.5C12 1.5 3 13.2 3 20.2a9 9 0 0 0 18 0C21 13.2 12 1.5 12 1.5z" />
      </svg>
      <h2 id="sacola-vazia">Sua sacola está vazia</h2>
      <p>Escolha um produto e deixe ele com a sua cara.</p>
      <Button to="/catalogo">Ver produtos</Button>
    </section>
  );
}
