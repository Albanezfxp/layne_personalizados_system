import {
  DIA_MS,
  HORA_INICIAL_GRAFICO,
  diaDoMes,
  horaLocal,
  inicioDoDia,
  mesCurto,
  mesLongo,
  rotuloDia,
  rotuloDiaCurto,
  somarDias,
  type Intervalo,
} from './dashboard.periodo.js';
import type { Periodo } from './dashboard.schema.js';
import type {
  ContagemStatus,
  Indicador,
  PontoVendas,
  SerieVendas,
  StatusPedido,
} from './dashboard.types.js';

/** Pagamento aprovado, já com o valor em centavos. */
export interface PagamentoPago {
  orderId: string;
  centavos: number;
  paidAt: Date;
}

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function reais(centavos: number): string {
  return brl.format(centavos / 100);
}

/** Decimal do Prisma (string/Decimal/number) -> centavos inteiros. */
export function paraCentavos(valor: { toString(): string } | number): number {
  return Math.round(Number(valor.toString()) * 100);
}

export const ORDEM_STATUS: StatusPedido[] = [
  'RECEBIDO',
  'EM_PRODUCAO',
  'PRONTO',
  'ENTREGUE',
];

/** Sempre devolve os 5 status, na ordem da produção, mesmo os zerados. */
export function contagemPorStatus(
  contagens: Partial<Record<StatusPedido, number>>,
): ContagemStatus[] {
  return ORDEM_STATUS.map((status) => ({
    status,
    quantidade: contagens[status] ?? 0,
  }));
}

export function totais(pagamentos: PagamentoPago[]) {
  const faturamento = pagamentos.reduce((soma, p) => soma + p.centavos, 0);
  const pedidos = new Set(pagamentos.map((p) => p.orderId)).size;
  const ticket = pedidos ? Math.round(faturamento / pedidos) : 0;
  return { faturamento, pedidos, ticket };
}

// ───────────────────────────── Gráfico de vendas ─────────────────────────────

function pontoVazio(rotuloDica: string, rotuloEixo?: string) {
  return {
    rotuloEixo,
    rotuloDica,
    centavos: 0,
    pedidos: new Set<string>(),
  };
}

function fecharPontos(
  buckets: ReturnType<typeof pontoVazio>[],
): PontoVendas[] {
  return buckets.map((b) => {
    const ponto: PontoVendas = {
      rotuloDica: b.rotuloDica,
      valorCentavos: b.centavos,
      pedidos: b.pedidos.size,
    };
    if (b.rotuloEixo !== undefined) ponto.rotuloEixo = b.rotuloEixo;
    return ponto;
  });
}

function serieHoje(pagamentos: PagamentoPago[], agora: Date): SerieVendas {
  const horaAtual = horaLocal(agora);
  const menorHora = Math.min(
    HORA_INICIAL_GRAFICO,
    horaAtual,
    ...pagamentos.map((p) => horaLocal(p.paidAt)),
  );
  const buckets = [];
  for (let hora = menorHora; hora <= horaAtual; hora++) {
    const ultima = hora === horaAtual;
    buckets.push(
      pontoVazio(
        ultima ? `Agora, desde as ${hora}h` : `Das ${hora}h às ${hora + 1}h`,
        ultima ? 'agora' : (hora - menorHora) % 2 === 0 ? `${hora}h` : undefined,
      ),
    );
  }
  for (const p of pagamentos) {
    const b = buckets[horaLocal(p.paidAt) - menorHora];
    if (!b) continue;
    b.centavos += p.centavos;
    b.pedidos.add(p.orderId);
  }
  return {
    titulo: 'Vendas por hora',
    descricao: `Faturamento de pedidos pagos hoje, das ${menorHora}h até agora`,
    pontos: fecharPontos(buckets),
    ultimoParcial: true,
    rotuloParcial: 'esta hora, ainda parcial',
  };
}

function serieDiaria(
  periodo: '7d' | 'mes',
  pagamentos: PagamentoPago[],
  intervalo: Intervalo,
  agora: Date,
): SerieVendas {
  const dias =
    Math.round((inicioDoDia(agora).getTime() - intervalo.inicio.getTime()) / DIA_MS) + 1;
  const diaHoje = diaDoMes(agora);
  const buckets = [];
  for (let i = 0; i < dias; i++) {
    const data = somarDias(intervalo.inicio, i);
    const dia = diaDoMes(data);
    const hoje = i === dias - 1;
    let eixo: string | undefined;
    if (periodo === '7d') {
      eixo = hoje ? 'hoje' : rotuloDiaCurto(data);
    } else if (hoje) {
      eixo = 'hoje';
    } else if (dia === 1) {
      eixo = `1 ${mesCurto(data)}`;
    } else if (dia % 5 === 0 && diaHoje - dia > 2) {
      // Marca de 5 em 5 dias, sem encostar no "hoje".
      eixo = String(dia);
    }
    buckets.push(
      pontoVazio(hoje ? `Hoje, ${dia} ${mesCurto(data)}` : rotuloDia(data), eixo),
    );
  }
  for (const p of pagamentos) {
    const i = Math.floor((p.paidAt.getTime() - intervalo.inicio.getTime()) / DIA_MS);
    const b = buckets[i];
    if (!b) continue;
    b.centavos += p.centavos;
    b.pedidos.add(p.orderId);
  }
  const primeiro = diaDoMes(intervalo.inicio);
  const mesInicio = mesLongo(intervalo.inicio);
  const mesFim = mesLongo(agora);
  const intervaloTexto =
    mesInicio === mesFim
      ? `${primeiro} a ${diaHoje} de ${mesFim}`
      : `${primeiro} de ${mesInicio} a ${diaHoje} de ${mesFim}`;
  return {
    titulo: 'Vendas por dia',
    descricao: `Faturamento diário de pedidos pagos, ${intervaloTexto}`,
    pontos: fecharPontos(buckets),
    ultimoParcial: true,
    rotuloParcial: 'hoje, ainda parcial',
  };
}

export function serieVendas(
  periodo: Periodo,
  pagamentos: PagamentoPago[],
  intervalo: Intervalo,
  agora: Date,
): SerieVendas {
  return periodo === 'hoje'
    ? serieHoje(pagamentos, agora)
    : serieDiaria(periodo, pagamentos, intervalo, agora);
}

// ───────────────────────────── Indicadores ─────────────────────────────

interface EntradaIndicadores {
  periodo: Periodo;
  atual: ReturnType<typeof totais>;
  anterior: ReturnType<typeof totais>;
  /** Nome do mês anterior ("outubro"), usado no período "mes". */
  mesAnterior: string;
  emAberto: number;
  emProducao: number;
}

const ROTULO_FATURAMENTO: Record<Periodo, string> = {
  hoje: 'Faturamento de hoje',
  '7d': 'Faturamento em 7 dias',
  mes: 'Faturamento do mês',
};

function plural(n: number, singular: string, pluralTexto: string): string {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

function apoioFaturamento(e: EntradaIndicadores): string {
  const { periodo, atual, anterior, mesAnterior } = e;
  const ref = {
    hoje: 'ontem',
    '7d': 'os 7 dias anteriores',
    mes: mesAnterior,
  }[periodo];
  if (anterior.faturamento === 0) {
    return atual.faturamento === 0
      ? 'Sem vendas no período'
      : `Sem vendas em ${ref} para comparar`;
  }
  const diff = atual.faturamento - anterior.faturamento;
  if (diff === 0) return `Igual a ${ref}`;
  if (periodo === 'hoje') {
    return `${reais(Math.abs(diff))} ${diff > 0 ? 'a mais' : 'a menos'} que ontem`;
  }
  const pct = Math.round((Math.abs(diff) / anterior.faturamento) * 100);
  return `${pct}% ${diff > 0 ? 'acima' : 'abaixo'} de ${ref}`;
}

function apoioPedidos(e: EntradaIndicadores): string {
  const { periodo, atual, anterior, mesAnterior } = e;
  if (atual.pedidos === 0 && anterior.pedidos === 0) {
    return 'Sem pedidos no período';
  }
  const ref = {
    hoje: 'ontem',
    '7d': 'nos 7 dias anteriores',
    mes: `em ${mesAnterior}`,
  }[periodo];
  const diff = atual.pedidos - anterior.pedidos;
  if (diff === 0) return `O mesmo que ${ref}`;
  return `${Math.abs(diff)} ${diff > 0 ? 'a mais' : 'a menos'} que ${ref}`;
}

function apoioTicket(e: EntradaIndicadores): string {
  const { periodo, atual, anterior, mesAnterior } = e;
  const ref = {
    hoje: 'de ontem',
    '7d': 'dos 7 dias anteriores',
    mes: `de ${mesAnterior}`,
  }[periodo];
  if (anterior.ticket === 0 || atual.ticket === 0) {
    return 'Sem pedidos suficientes para comparar';
  }
  const diff = atual.ticket - anterior.ticket;
  if (diff === 0) return `Igual ao ticket ${ref}`;
  return `${reais(Math.abs(diff))} ${diff > 0 ? 'acima' : 'abaixo'} do ticket ${ref}`;
}

export function montarIndicadores(e: EntradaIndicadores): Indicador[] {
  return [
    {
      id: 'faturamento',
      rotulo: ROTULO_FATURAMENTO[e.periodo],
      valor: e.atual.faturamento,
      formato: 'moeda',
      apoio: apoioFaturamento(e),
      icone: 'dinheiro',
      tom: 'rosa',
    },
    {
      id: 'pedidos',
      rotulo: 'Pedidos pagos',
      valor: e.atual.pedidos,
      formato: 'numero',
      apoio: apoioPedidos(e),
      icone: 'pedidos',
      tom: 'azul',
    },
    {
      id: 'ticket',
      rotulo: 'Ticket médio',
      valor: e.atual.ticket,
      formato: 'moeda',
      apoio: apoioTicket(e),
      icone: 'ticket',
      tom: 'roxo',
    },
    {
      id: 'aberto',
      rotulo: 'Em aberto na fila',
      valor: e.emAberto,
      formato: 'numero',
      apoio: `${e.emProducao} em produção agora`,
      icone: 'producao',
      tom: 'amarelo',
    },
  ];
}
