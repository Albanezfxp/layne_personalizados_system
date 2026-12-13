import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { AvisoFlutuante } from "../../components/ui/AvisoFlutuante";
import { Button } from "../../components/ui/Button";
import { CarregandoGota } from "../../components/ui/CarregandoGota";
import { DialogoBairro } from "../../features/admin/components/frete/DialogoBairro";
import { DialogoGrupo } from "../../features/admin/components/frete/DialogoGrupo";
import { mensagemDeErro } from "../../features/admin/components/frete/formularioGrupo";
import { DialogoMover } from "../../features/admin/components/frete/DialogoMover";
import { ListaBairros } from "../../features/admin/components/frete/ListaBairros";
import { ListaGrupos } from "../../features/admin/components/frete/ListaGrupos";
import { ResumoFrete } from "../../features/admin/components/frete/ResumoFrete";
import { RetiradaLoja } from "../../features/admin/components/frete/RetiradaLoja";
import {
  useFretePainel,
  type DadosBairro,
  type DadosGrupo,
  type DestinoBairros,
  type GrupoFrete,
} from "../../features/admin/useFretePainel";
import type { Aviso } from "../../features/products/useCarrinhoDemo";
import styles from "./FretePage.module.css";

const ABAS = [
  ["entrega", "Entrega"],
  ["grupos", "Grupos de frete"],
  ["retirada", "Retirada na loja"],
  ["resumo", "Resumo do mês"],
] as const;
type Aba = (typeof ABAS)[number][0];

const plural = (n: number, um: string, varios: string) =>
  `${n} ${n === 1 ? um : varios}`;

/**
 * Frete e retirada: os bairros atendidos (lista no formato de Clientes), os grupos que definem
 * valor e prazo, a retirada na loja e os números do mês. A aba fica na URL.
 */
export default function FretePage() {
  const [params, setParams] = useSearchParams();
  const frete = useFretePainel();
  const { dados, buscando, erro, recarregar } = frete;

  const aba: Aba = ABAS.some(([k]) => k === params.get("aba"))
    ? (params.get("aba") as Aba)
    : "entrega";

  // `null` = fechado; `{ grupo: null }` = novo grupo.
  const [edicao, setEdicao] = useState<{ grupo: GrupoFrete | null } | null>(
    null,
  );
  const [novoBairro, setNovoBairro] = useState(false);
  const [moverIds, setMoverIds] = useState<string[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // Muda a cada ação em lote concluída: a lista remonta e a seleção volta vazia.
  const [versaoSelecao, setVersaoSelecao] = useState(0);

  const [aviso, setAviso] = useState<Aviso | null>(null);
  const contadorAviso = useRef(0);
  useEffect(() => {
    if (!aviso) return;
    const fim = window.setTimeout(
      () => setAviso(null),
      aviso.tom === "danger" ? 7000 : 3500,
    );
    return () => window.clearTimeout(fim);
  }, [aviso]);

  function avisar(texto: string, tom: Aviso["tom"] = "success") {
    contadorAviso.current += 1;
    setAviso({ id: contadorAviso.current, texto, tom });
  }

  // No celular as abas passam da tela: a escolhida desliza até o meio da faixa.
  const faixaAbas = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const faixa = faixaAbas.current
    const botao = document.getElementById(`aba-${aba}`)
    if (!faixa || !botao) return
    // Só depois das fontes: antes delas as abas ainda não têm a largura final.
    void document.fonts.ready.then(() => {
      const caixa = faixa.getBoundingClientRect()
      const alvo = botao.getBoundingClientRect()
      faixa.scrollBy({ left: alvo.left + alvo.width / 2 - (caixa.left + caixa.width / 2) })
    })
  }, [aba])

  function irParaAba(nova: Aba) {
    // Trocar de aba leva só a aba: busca, filtros e página são da lista de bairros.
    setParams(nova === "entrega" ? {} : { aba: nova }, { replace: true });
  }

  function teclaNaAba(e: KeyboardEvent<HTMLButtonElement>) {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const proxima =
      ABAS[
        (ABAS.findIndex(([k]) => k === aba) + passo + ABAS.length) % ABAS.length
      ][0];
    irParaAba(proxima);
    // O foco acompanha a aba escolhida.
    requestAnimationFrame(() =>
      document.getElementById(`aba-${proxima}`)?.focus(),
    );
  }

  async function salvarGrupo(dadosGrupo: DadosGrupo) {
    const grupo = edicao?.grupo;
    if (grupo) await frete.atualizarGrupo(grupo.id, dadosGrupo);
    else await frete.criarGrupo(dadosGrupo);
    setEdicao(null);
    avisar(
      grupo
        ? "Grupo salvo."
        : "Grupo criado. Mova bairros para ele na aba Entrega.",
    );
  }

  async function salvarBairro(dadosBairro: DadosBairro) {
    await frete.criarBairro(dadosBairro);
    setNovoBairro(false);
    avisar(`${dadosBairro.name} adicionado.`);
  }

  async function excluirGrupo() {
    if (!edicao?.grupo) return;
    await frete.removerGrupo(edicao.grupo.id);
    setEdicao(null);
    avisar("Grupo excluído.");
  }

  async function moverBairros(destino: DestinoBairros) {
    if (!moverIds) return;
    await frete.moverBairros(moverIds, destino);
    avisar(`${plural(moverIds.length, "bairro movido", "bairros movidos")}.`);
    setMoverIds(null);
    setVersaoSelecao((v) => v + 1);
  }

  async function definirSituacao(ids: string[], ativo: boolean) {
    setOcupado(true);
    try {
      await frete.definirSituacao(ids, ativo);
      avisar(
        `${plural(ids.length, ativo ? "bairro ativado" : "bairro desativado", ativo ? "bairros ativados" : "bairros desativados")}.`,
      );
      setVersaoSelecao((v) => v + 1);
    } catch (e) {
      avisar(mensagemDeErro(e), "danger");
    } finally {
      setOcupado(false);
    }
  }

  const resumo = dados?.resumo;
  const bairrosParaMover =
    dados && moverIds
      ? dados.bairros.filter((b) => moverIds.includes(b.id))
      : [];

  return (
    <>
      <title>Frete e retirada · Painel Layne</title>

      <header className={styles.cabecalho}>
        <div className={styles.titulos}>
          <h1 className={styles.titulo}>Frete e retirada</h1>
          <p className={styles.subtitulo}>
            {resumo
              ? `${plural(resumo.bairrosAtendidos, "bairro atendido", "bairros atendidos")} · ${plural(resumo.grupos, "grupo", "grupos")} de frete`
              : "Quanto custa a entrega em cada bairro e como funciona a retirada na loja."}
            {resumo && resumo.bairrosAConfirmar > 0 && (
              <>
                {" · "}
                <button
                  type="button"
                  className={styles.aConfirmar}
                  onClick={() => setParams({ ver: "confirmar" }, { replace: true })}
                >
                  {resumo.bairrosAConfirmar} com valor a confirmar
                </button>
              </>
            )}
          </p>
        </div>

        <div className={styles.ferramentas}>
          <Button
            variante="contorno"
            tamanho="compacto"
            disabled={!dados}
            onClick={() => setNovoBairro(true)}
          >
            Novo bairro
          </Button>
          <Button
            tamanho="compacto"
            disabled={!dados}
            onClick={() => setEdicao({ grupo: null })}
          >
            Novo grupo
          </Button>
        </div>
      </header>

      <div
        ref={faixaAbas}
        className={styles.abas}
        role="tablist"
        aria-label="Seções de frete e retirada"
      >
        {ABAS.map(([k, rotulo]) => (
          <button
            key={k}
            id={`aba-${k}`}
            type="button"
            role="tab"
            className={styles.aba}
            aria-selected={k === aba}
            aria-controls="painel-frete"
            tabIndex={k === aba ? 0 : -1}
            onClick={() => irParaAba(k)}
            onKeyDown={teclaNaAba}
          >
            {rotulo}
          </button>
        ))}
      </div>

      <div
        id="painel-frete"
        role="tabpanel"
        aria-labelledby={`aba-${aba}`}
        className={styles.painelAba}
      >
        {aba === "retirada" ? (
          <RetiradaLoja onAvisar={avisar} />
        ) : dados ? (
          <>
            {aba === "entrega" && (
              <ListaBairros
                key={versaoSelecao}
                bairros={dados.bairros}
                grupos={dados.grupos}
                atualizando={buscando}
                diasResumo={dados.resumo.dias}
                ocupado={ocupado}
                onMover={(sel) => setMoverIds(sel.map((b) => b.id))}
                onDefinirSituacao={(sel, ativo) =>
                  void definirSituacao(
                    sel.map((b) => b.id),
                    ativo,
                  )
                }
              />
            )}
            {aba === "grupos" && (
              <ListaGrupos
                grupos={dados.grupos}
                atualizando={buscando}
                onEditar={(grupo) => setEdicao({ grupo })}
              />
            )}
            {aba === "resumo" && (
              <ResumoFrete resumo={dados.resumo} bairros={dados.bairros} />
            )}
          </>
        ) : erro ? (
          <div className={styles.estado} role="alert">
            <p>Não deu para carregar o frete.</p>
            <Button variante="contorno" tamanho="compacto" onClick={recarregar}>
              Tentar de novo
            </Button>
          </div>
        ) : (
          <CarregandoGota texto="Carregando o frete" />
        )}
      </div>

      <DialogoGrupo
        aberto={edicao !== null}
        grupo={edicao?.grupo ?? null}
        onSalvar={salvarGrupo}
        onExcluir={excluirGrupo}
        onFechar={() => setEdicao(null)}
      />

      <DialogoBairro
        aberto={novoBairro}
        grupos={dados?.grupos ?? []}
        onSalvar={salvarBairro}
        onFechar={() => setNovoBairro(false)}
      />

      <DialogoMover
        aberto={moverIds !== null}
        bairros={bairrosParaMover}
        grupos={dados?.grupos ?? []}
        onConfirmar={moverBairros}
        onFechar={() => setMoverIds(null)}
      />

      <AvisoFlutuante aviso={aviso} />
    </>
  );
}
