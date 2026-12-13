import { describe, expect, it } from 'vitest';
import {
  contagemPorStatus,
  montarIndicadores,
  serieVendas,
  totais,
  type PagamentoPago,
} from './dashboard.mapper.js';
import { intervaloDoPeriodo } from './dashboard.periodo.js';

// 20/11/2026 às 14h em Brasília (UTC-3) = 17h UTC.
const AGORA = new Date('2026-11-20T17:00:00.000Z');

function pagamento(orderId: string, centavos: number, iso: string): PagamentoPago {
  return { orderId, centavos, paidAt: new Date(iso) };
}

describe('intervaloDoPeriodo', () => {
  it('hoje: começa à meia-noite de Brasília e compara com o mesmo horário de ontem', () => {
    const i = intervaloDoPeriodo('hoje', AGORA);
    expect(i.inicio.toISOString()).toBe('2026-11-20T03:00:00.000Z');
    expect(i.anteriorInicio.toISOString()).toBe('2026-11-19T03:00:00.000Z');
    expect(i.anteriorFim.toISOString()).toBe('2026-11-19T17:00:00.000Z');
  });

  it('7d: 6 dias atrás até agora, contra os 7 dias anteriores', () => {
    const i = intervaloDoPeriodo('7d', AGORA);
    expect(i.inicio.toISOString()).toBe('2026-11-14T03:00:00.000Z');
    expect(i.anteriorInicio.toISOString()).toBe('2026-11-07T03:00:00.000Z');
  });

  it('mes: do dia 1 até agora, contra o mesmo trecho do mês anterior', () => {
    const i = intervaloDoPeriodo('mes', AGORA);
    expect(i.inicio.toISOString()).toBe('2026-11-01T03:00:00.000Z');
    expect(i.anteriorInicio.toISOString()).toBe('2026-10-01T03:00:00.000Z');
    expect(i.anteriorFim.getTime() - i.anteriorInicio.getTime()).toBe(
      AGORA.getTime() - i.inicio.getTime(),
    );
  });

  it('personalizado: do começo de "de" ao fim de "ate", contra o trecho anterior de mesma duração', () => {
    const i = intervaloDoPeriodo('personalizado', AGORA, { de: '2026-11-10', ate: '2026-11-12' });
    expect(i.inicio.toISOString()).toBe('2026-11-10T03:00:00.000Z');
    expect(i.fim.toISOString()).toBe('2026-11-13T02:59:59.999Z');
    expect(i.dias).toBe(3);
    expect(i.anteriorInicio.toISOString()).toBe('2026-11-07T03:00:00.000Z');
    expect(i.anteriorFim.toISOString()).toBe('2026-11-10T02:59:59.999Z');
  });

  it('personalizado: fim no futuro é levado até agora', () => {
    const i = intervaloDoPeriodo('personalizado', AGORA, { de: '2026-11-18', ate: '2026-12-31' });
    expect(i.fim.toISOString()).toBe(AGORA.toISOString());
    expect(i.dias).toBe(3);
  });

  it('personalizado: começo no futuro é levado para hoje', () => {
    const i = intervaloDoPeriodo('personalizado', AGORA, { de: '2026-12-05', ate: '2026-12-06' });
    expect(i.inicio.toISOString()).toBe('2026-11-20T03:00:00.000Z');
    expect(i.dias).toBe(1);
  });

  it('pagamento às 23h30 de Brasília ainda cai no dia local', () => {
    const i = intervaloDoPeriodo('hoje', new Date('2026-11-21T02:59:00.000Z'));
    expect(i.inicio.toISOString()).toBe('2026-11-20T03:00:00.000Z');
  });
});

describe('serieVendas com período livre', () => {
  it('um dia que já passou: vendas por hora, sem ponto parcial', () => {
    const intervalo = intervaloDoPeriodo('personalizado', AGORA, { de: '2026-11-12', ate: '2026-11-12' });
    const serie = serieVendas(
      'personalizado',
      [pagamento('a', 5000, '2026-11-12T18:10:00Z')], // 15h10 em Brasília
      intervalo,
      AGORA,
    );
    expect(serie.titulo).toBe('Vendas por hora');
    expect(serie.ultimoParcial).toBe(false);
    expect(serie.pontos.find((p) => p.rotuloDica === 'Das 15h às 16h')?.valorCentavos).toBe(5000);
  });

  it('vários dias: um ponto por dia, parcial só se vai até hoje', () => {
    const passado = intervaloDoPeriodo('personalizado', AGORA, { de: '2026-11-03', ate: '2026-11-09' });
    const serie = serieVendas('personalizado', [pagamento('a', 3000, '2026-11-05T15:00:00Z')], passado, AGORA);
    expect(serie.pontos).toHaveLength(7);
    expect(serie.pontos[2].valorCentavos).toBe(3000);
    expect(serie.ultimoParcial).toBe(false);

    const ate = intervaloDoPeriodo('personalizado', AGORA, { de: '2026-11-18', ate: '2026-11-20' });
    expect(serieVendas('personalizado', [], ate, AGORA).ultimoParcial).toBe(true);
  });
});

describe('totais', () => {
  it('soma o faturamento, conta pedidos distintos e calcula o ticket', () => {
    const t = totais([
      pagamento('a', 10000, '2026-11-20T15:00:00Z'),
      pagamento('a', 2000, '2026-11-20T15:30:00Z'),
      pagamento('b', 8000, '2026-11-20T16:00:00Z'),
    ]);
    expect(t).toEqual({ faturamento: 20000, pedidos: 2, ticket: 10000 });
  });

  it('sem pagamentos devolve zeros', () => {
    expect(totais([])).toEqual({ faturamento: 0, pedidos: 0, ticket: 0 });
  });
});

describe('serieVendas', () => {
  it('mes: um ponto por dia até hoje, somando o dia certo', () => {
    const intervalo = intervaloDoPeriodo('mes', AGORA);
    const serie = serieVendas(
      'mes',
      [
        pagamento('a', 5000, '2026-11-01T12:00:00Z'),
        pagamento('b', 7000, '2026-11-20T15:00:00Z'),
      ],
      intervalo,
      AGORA,
    );
    expect(serie.pontos).toHaveLength(20);
    expect(serie.pontos[0]).toMatchObject({
      rotuloEixo: '1 nov',
      valorCentavos: 5000,
      pedidos: 1,
    });
    expect(serie.pontos[19]).toMatchObject({
      rotuloEixo: 'hoje',
      rotuloDica: 'Hoje, 20 nov',
      valorCentavos: 7000,
    });
    // dia 15 recebe marca; dia 20 é "hoje"
    expect(serie.pontos[14].rotuloEixo).toBe('15');
    expect(serie.descricao).toBe(
      'Faturamento diário de pedidos pagos, 1 a 20 de novembro',
    );
  });

  it('7d: sete pontos, o último é "hoje"', () => {
    const intervalo = intervaloDoPeriodo('7d', AGORA);
    const serie = serieVendas('7d', [], intervalo, AGORA);
    expect(serie.pontos).toHaveLength(7);
    expect(serie.pontos.at(-1)?.rotuloEixo).toBe('hoje');
  });

  it('hoje: pontos por hora das 8h até a hora atual', () => {
    const intervalo = intervaloDoPeriodo('hoje', AGORA);
    const serie = serieVendas(
      'hoje',
      [pagamento('a', 12000, '2026-11-20T13:10:00Z')], // 10h em Brasília
      intervalo,
      AGORA,
    );
    expect(serie.titulo).toBe('Vendas por hora');
    expect(serie.pontos).toHaveLength(7); // 8h..14h
    expect(serie.pontos[2]).toMatchObject({ valorCentavos: 12000, pedidos: 1 });
    expect(serie.pontos.at(-1)?.rotuloEixo).toBe('agora');
  });
});

describe('montarIndicadores', () => {
  const base = {
    periodo: 'mes' as const,
    mesAnterior: 'outubro',
    emAberto: 28,
    emProducao: 12,
  };

  it('compara o mês com o anterior em porcentagem', () => {
    const [fat, pedidos, ticket, aberto] = montarIndicadores({
      ...base,
      atual: { faturamento: 112000, pedidos: 10, ticket: 11200 },
      anterior: { faturamento: 100000, pedidos: 10, ticket: 10000 },
    });
    expect(fat.apoio).toBe('12% acima de outubro');
    expect(pedidos.apoio).toBe('O mesmo que em outubro');
    expect(ticket.apoio).toContain('acima do ticket de outubro');
    expect(aberto.apoio).toBe('12 em produção agora');
  });

  it.each([
    ['hoje', 5, 2, '3 a mais que ontem'],
    ['7d', 2, 4, '2 a menos que nos 7 dias anteriores'],
    ['mes', 1, 0, '1 a mais que em outubro'],
    ['hoje', 0, 0, 'Sem pedidos no período'],
  ] as const)('pedidos pagos (%s): %i contra %i', (periodo, agora, antes, texto) => {
    const [, pedidos] = montarIndicadores({
      ...base,
      periodo,
      atual: { faturamento: 0, pedidos: agora, ticket: 0 },
      anterior: { faturamento: 0, pedidos: antes, ticket: 0 },
    });
    expect(pedidos.apoio).toBe(texto);
  });

  it('período livre: compara com o anterior de mesma duração', () => {
    const entrada = {
      ...base,
      periodo: 'personalizado' as const,
      atual: { faturamento: 150000, pedidos: 3, ticket: 50000 },
      anterior: { faturamento: 100000, pedidos: 2, ticket: 50000 },
    };
    const [fat, pedidos, ticket] = montarIndicadores({ ...entrada, dias: 5 });
    expect(fat.rotulo).toBe('Faturamento do período');
    expect(fat.apoio).toBe('50% acima do período anterior');
    expect(pedidos.apoio).toBe('1 a mais que o período anterior');
    expect(ticket.apoio).toBe('Igual ao ticket do período anterior');
    expect(montarIndicadores({ ...entrada, dias: 1 })[0].apoio).toBe('50% acima do dia anterior');
  });

  it('hoje: diferença em reais e sem divisão por zero', () => {
    const [fat] = montarIndicadores({
      ...base,
      periodo: 'hoje',
      atual: { faturamento: 0, pedidos: 0, ticket: 0 },
      anterior: { faturamento: 0, pedidos: 0, ticket: 0 },
    });
    expect(fat.apoio).toBe('Sem vendas no período');
  });
});

describe('auxiliares', () => {
  it('contagemPorStatus devolve os 5 status, zerando os ausentes', () => {
    const r = contagemPorStatus({ EM_PRODUCAO: 3 });
    expect(r.map((s) => s.status)).toEqual([
      'RECEBIDO',
      'EM_PRODUCAO',
      'PRONTO',
      'ENTREGUE',
    ]);
    expect(r.find((s) => s.status === 'EM_PRODUCAO')?.quantidade).toBe(3);
    expect(r.find((s) => s.status === 'PRONTO')?.quantidade).toBe(0);
  });
});
