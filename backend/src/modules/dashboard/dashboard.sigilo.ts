import type {
  Indicador,
  PontoVendas,
  ProdutoVendido,
  VisaoGeral,
} from './dashboard.types.js';

/*
 * O que sai da Visão geral para quem não destravou com a senha do proprietário:
 * faturamento, ticket médio e valores do gráfico e do ranking vão nulos.
 * Contagens (pedidos, unidades, fila) continuam, porque a equipe precisa delas.
 */

type SemValor<T, C extends keyof T> = Omit<T, C> & Record<C, T[C] | null>;

export type VisaoGeralEntregue = Omit<
  VisaoGeral,
  'indicadores' | 'vendas' | 'maisVendidos'
> & {
  valoresBloqueados: boolean;
  indicadores: SemValor<Indicador, 'valor'>[];
  vendas: Omit<VisaoGeral['vendas'], 'pontos'> & {
    pontos: SemValor<PontoVendas, 'valorCentavos'>[];
  };
  maisVendidos: SemValor<ProdutoVendido, 'valorCentavos'>[];
};

export function protegerVisaoGeral(
  visao: VisaoGeral,
  liberado: boolean,
): VisaoGeralEntregue {
  if (liberado) return { ...visao, valoresBloqueados: false };
  return {
    ...visao,
    valoresBloqueados: true,
    // O texto de apoio dos valores em dinheiro também cita reais e percentuais.
    indicadores: visao.indicadores.map((i) =>
      i.formato === 'moeda' ? { ...i, valor: null, apoio: '' } : i,
    ),
    vendas: {
      ...visao.vendas,
      pontos: visao.vendas.pontos.map((p) => ({ ...p, valorCentavos: null })),
    },
    maisVendidos: visao.maisVendidos.map((p) => ({
      ...p,
      valorCentavos: null,
    })),
  };
}
