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
import { ErroApi } from "../../lib/api";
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
import { MiniaturaItem } from "../../features/cart/components/MiniaturaItem";
import {
  buscarBairro,
  useAreaEntrega,
} from "../../features/cart/areaEntrega";
import { useAviso } from "../../features/products/useCarrinhoDemo";
import { formatarPreco } from "../../utils/formatarPreco";
import { cx } from "../../utils/texto";
import styles from "./CarrinhoPage.module.css";
import { Button } from "@/components/ui/Button";
import { Alert } from "../../components/ui/Alert";
import { useConfiguracoesPublicas } from "../../features/configuracoes/configuracoesPublicas";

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
  const loja = useConfiguracoesPublicas();

  const [fase, setFase] = useState<Fase>("sacola");
  const [dados, setDados] = useState<DadosCheckout>(lerDados);
  const [erros, setErros] = useState<ErrosCheckout>({});
  const [enviando, setEnviando] = useState(false);
  const [recibo, setRecibo] = useState<ReciboPedido | null>(null);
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
  // Item acima do estoque da cor: o cliente ajusta antes de seguir (o estoque também cai ao pagar).
  const faltaEstoque = linhas.some((l) => l.estoque !== null && l.unidades > l.estoque);
  const areaEntrega = useAreaEntrega(checkout && dados.entrega === "ENTREGA");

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

  // A loja desligou a forma de entrega que estava escolhida: passa para a que sobrou.
  useEffect(() => {
    if (!loja.allowPickup && loja.allowDelivery && dadosRef.current.entrega === "RETIRADA")
      alterarCampo("entrega", "ENTREGA");
    if (!loja.allowDelivery && loja.allowPickup && dadosRef.current.entrega === "ENTREGA")
      alterarCampo("entrega", "RETIRADA");
  }, [loja.allowPickup, loja.allowDelivery, alterarCampo]);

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
    if (faltaEstoque) return;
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
    // O botão focado sai da tela: leva o foco ao item que ocupou o lugar (ou ao título).
    requestAnimationFrame(() => {
      const botoes = document.querySelectorAll<HTMLElement>("[data-remover]");
      const destino =
        botoes[Math.min(posicao, botoes.length - 1)] ??
        document.getElementById("sacola-vazia");
      destino?.focus();
    });
    avisar(`${nomeCompleto(linha.produto)} saiu da sacola.`, {
      rotulo: "Desfazer",
      executar: () => carrinho.restaurar(linha, posicao),
    });
  }

  function finalizar(evento: FormEvent) {
    evento.preventDefault();
    const encontrados = validarTudo(dados);
    // Só entregamos nos bairros da tabela (o backend confere de novo).
    if (dados.entrega === "ENTREGA" && !encontrados.bairro && !bairro)
      encontrados.bairro = "Escolha um bairro atendido.";
    setErros(encontrados);
    const primeiro = ORDEM_CAMPOS.find((c) => encontrados[c]);
    if (primeiro) {
      const campo = document.querySelector<HTMLElement>(
        `[data-campo="${primeiro}"]`,
      );
      campo?.focus();
      campo?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setEnviando(true);
    if (dados.pagamento === "PIX") {
      // Por ora o Pix só registra o pedido (pagamento PENDENTE); a cobrança entra com o gateway.
      enviarPedido(dados, linhas)
        .then((criado) => {
          limparPendente.current = true;
          setRecibo({
            pedido: criado,
            linhas,
            totalCentavos: Math.round(Number(criado.total) * 100),
            dados,
          });
          window.scrollTo({ top: 0, behavior: "smooth" });
        })
        .catch((erro: unknown) =>
          avisar(
            erro instanceof ArteExpiradaError ||
              (erro instanceof ErroApi &&
                (erro.status === 400 || erro.status === 409))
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
  const bairro = retirada
    ? undefined
    : buscarBairro(areaEntrega.areas, dados.cidade, dados.bairro);
  const freteCentavos = bairro ? Math.round(Number(bairro.valor) * 100) : 0;
  const valorFrete = bairro
    ? `${bairro.aConfirmar ? "a partir de " : ""}${formatarPreco(freteCentavos)}`
    : "Escolha o bairro";
  const textoFrete = !checkout
    ? "Na próxima etapa"
    : retirada
      ? "Grátis"
      : valorFrete;
  const totalCentavos = subtotalCentavos + (checkout ? freteCentavos : 0);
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
                        textoFrete={retirada ? "Por bairro" : valorFrete}
                        areaEntrega={areaEntrega}
                        permiteRetirada={loja.allowPickup}
                        permiteEntrega={loja.allowDelivery}
                        rodape={
                          <div className={styles.rodapeForm}>
                            {loja.ordersPaused && (
                              <Alert tone="warning">
                                {loja.pausedMessage ??
                                  "A loja não está recebendo novos pedidos agora. Volte em breve."}
                              </Alert>
                            )}
                            <div className={styles.totalForm}>
                              <span>Total</span>
                              <strong>{formatarPreco(totalCentavos)}</strong>
                            </div>
                            <Button
                              type="submit"
                              bloco
                              className={styles.finalizar}
                              disabled={enviando || faltaEstoque || loja.ordersPaused}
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
                                : bairro?.aConfirmar
                                  ? "O frete deste bairro é a partir do valor mostrado: a Layne confirma com você."
                                  : "Entregamos em Cabedelo e João Pessoa."}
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
                          <MiniaturaItem linha={linha} />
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
                    disabled={faltaEstoque}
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
                    <Icone nome="check" tamanho={18} />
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
          <Button onClick={confirmarSacola} disabled={faltaEstoque}>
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
}

/** Os itens "caem" na faixa: miniaturas empilhadas + total, com atalho para voltar ao catálogo. */
function FaixaSacola({
  linhas,
  rotuloItens,
  totalCentavos,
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
            <MiniaturaItem linha={linha} />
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
      <Link to="/catalogo" className={styles.faixaEditar}>
        Continuar comprando
      </Link>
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
      <h2 id="sacola-vazia" tabIndex={-1}>Sua sacola está vazia</h2>
      <p>Escolha um produto e deixe ele com a sua cara.</p>
      <Button to="/catalogo">Ver produtos</Button>
    </section>
  );
}
