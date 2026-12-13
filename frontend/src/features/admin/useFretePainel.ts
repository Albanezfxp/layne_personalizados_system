import { useCallback } from "react";
import { api } from "../../lib/api";
import { CHAVES, descartarRespostasPendentes, invalidar } from "./cacheDados";
import { useDadosEmCache } from "./useDadosEmCache";

/** Grupo de frete: bairros que a Layne atende pelo mesmo valor e prazo. */
export interface GrupoFrete {
  id: string;
  nome: string;
  /** Decimal com 2 casas, como a API devolve ("6.00"). */
  valor: string;
  prazoDias: number | null;
  /** Valor provisório: a Layne ainda não confirmou. */
  aConfirmar: boolean;
  ativo: boolean;
  bairros: number;
  cidades: string[];
}

export interface BairroFrete {
  id: string;
  cidade: string;
  nome: string;
  ativo: boolean;
  grupoId: string;
  grupo: string;
  grupoAtivo: boolean;
  valor: string;
  prazoDias: number | null;
  aConfirmar: boolean;
  /** Pedidos de entrega pagos nos últimos `resumo.dias` dias. */
  pedidos: number;
}

export interface ResumoFrete {
  dias: number;
  bairrosAtendidos: number;
  bairrosAConfirmar: number;
  grupos: number;
  entregas: number;
  retiradas: number;
  /** Null sem a senha do proprietário. */
  freteArrecadado: string | null;
}

/** `GET /shipping-zones/painel`. */
export interface PainelFrete {
  grupos: GrupoFrete[];
  bairros: BairroFrete[];
  resumo: ResumoFrete;
}

/** O que a tela envia para criar ou editar um grupo. */
export interface DadosGrupo {
  name: string;
  /** Decimal com ponto ("6.50"). */
  fee: string;
  estimatedDays: number | null;
  aConfirmar: boolean;
  active: boolean;
}

/** O que a tela envia para cadastrar um bairro novo. */
export interface DadosBairro {
  city: string;
  name: string;
  zoneId: string;
}

export type SituacaoBairro = "confirmado" | "confirmar" | "desativado";

export const ROTULO_SITUACAO: Record<SituacaoBairro, string> = {
  confirmado: "Confirmado",
  confirmar: "A confirmar",
  desativado: "Desativado",
};

/** Desativado vale para o bairro ou para o grupo dele: em ambos o checkout não atende. */
export function situacaoDe(
  b: Pick<BairroFrete, "ativo" | "grupoAtivo" | "aConfirmar">,
): SituacaoBairro {
  if (!b.ativo || !b.grupoAtivo) return "desativado";
  return b.aConfirmar ? "confirmar" : "confirmado";
}

export const emCentavos = (valor: string) =>
  Math.round(Number(valor) * 100) || 0;

export function textoPrazo(dias: number | null): string {
  if (dias === null) return "—";
  if (dias === 0) return "No dia";
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

/** Destino de "mover bairros": um grupo que já existe ou um grupo novo criado junto. */
export type DestinoBairros = { zoneId: string } | { newZone: DadosGrupo };

/**
 * Frete da loja para a aba Frete e retirada: grupos, bairros e números do mês. Toda alteração
 * confirmada pela API invalida o guardado, e a tela busca de novo.
 */
export function useFretePainel() {
  const consulta = useDadosEmCache(CHAVES.frete, () =>
    api<PainelFrete>("/shipping-zones/painel"),
  );

  const aplicar = useCallback(
    async <T>(chamada: () => Promise<T>): Promise<T> => {
      const resposta = await chamada();
      descartarRespostasPendentes();
      invalidar(CHAVES.frete);
      return resposta;
    },
    [],
  );

  const enviar = (caminho: string, metodo: string, corpo?: unknown) =>
    api<unknown>(caminho, {
      method: metodo,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });

  return {
    ...consulta,
    criarGrupo: (dados: DadosGrupo) =>
      aplicar(() => enviar("/shipping-zones", "POST", dados)),
    atualizarGrupo: (id: string, dados: DadosGrupo) =>
      aplicar(() => enviar(`/shipping-zones/${id}`, "PATCH", dados)),
    removerGrupo: (id: string) =>
      aplicar(() => enviar(`/shipping-zones/${id}`, "DELETE")),
    moverBairros: (ids: string[], destino: DestinoBairros) =>
      aplicar(() =>
        enviar("/shipping-zones/bairros/mover", "PATCH", { ids, ...destino }),
      ),
    criarBairro: (dados: DadosBairro) =>
      aplicar(() => enviar("/shipping-zones/bairros", "POST", dados)),
    definirSituacao: (ids: string[], ativo: boolean) =>
      aplicar(() =>
        enviar("/shipping-zones/bairros/situacao", "PATCH", {
          ids,
          active: ativo,
        }),
      ),
  };
}
