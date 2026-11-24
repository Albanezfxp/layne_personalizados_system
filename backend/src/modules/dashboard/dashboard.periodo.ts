import type { Periodo } from './dashboard.schema.js';

/*
 * Datas do painel no fuso da loja (America/Sao_Paulo, UTC-3 fixo: o Brasil
 * não tem mais horário de verão). Trabalhamos com um "relógio local" deslocado
 * em -3h e lido com os getters UTC.
 */

const OFFSET_MS = 3 * 3_600_000;
const HORA_MS = 3_600_000;
const DIA_MS = 24 * HORA_MS;

/** Hora de início do gráfico de "hoje" (a loja abre às 8h). */
export const HORA_INICIAL_GRAFICO = 8;

const fmtDiaSemana = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  timeZone: 'UTC',
});
const fmtDiaSemanaCurto = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  timeZone: 'UTC',
});
const fmtMesCurto = new Intl.DateTimeFormat('pt-BR', {
  month: 'short',
  timeZone: 'UTC',
});
const fmtMesLongo = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  timeZone: 'UTC',
});

/** Instante real -> relógio local (ler com getUTC*). */
function local(instante: Date): Date {
  return new Date(instante.getTime() - OFFSET_MS);
}

/** Meia-noite local (como instante real) do dia que contém `instante`. */
export function inicioDoDia(instante: Date): Date {
  const l = local(instante);
  return new Date(
    Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate()) + OFFSET_MS,
  );
}

export function inicioDoMes(instante: Date): Date {
  const l = local(instante);
  return new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), 1) + OFFSET_MS);
}

function inicioDoMesAnterior(instante: Date): Date {
  const l = local(instante);
  return new Date(
    Date.UTC(l.getUTCFullYear(), l.getUTCMonth() - 1, 1) + OFFSET_MS,
  );
}

export function horaLocal(instante: Date): number {
  return local(instante).getUTCHours();
}

/** aaaa-mm-dd no fuso da loja. */
export function dataIso(instante: Date): string {
  return local(instante).toISOString().slice(0, 10);
}

export function somarDias(instante: Date, dias: number): Date {
  return new Date(instante.getTime() + dias * DIA_MS);
}

export interface Intervalo {
  inicio: Date;
  fim: Date;
  /** Período equivalente anterior, com a mesma duração decorrida. */
  anteriorInicio: Date;
  anteriorFim: Date;
}

export function intervaloDoPeriodo(periodo: Periodo, agora: Date): Intervalo {
  if (periodo === 'hoje') {
    const inicio = inicioDoDia(agora);
    return {
      inicio,
      fim: agora,
      anteriorInicio: new Date(inicio.getTime() - DIA_MS),
      anteriorFim: new Date(agora.getTime() - DIA_MS),
    };
  }
  if (periodo === '7d') {
    const inicio = new Date(inicioDoDia(agora).getTime() - 6 * DIA_MS);
    return {
      inicio,
      fim: agora,
      anteriorInicio: new Date(inicio.getTime() - 7 * DIA_MS),
      anteriorFim: new Date(agora.getTime() - 7 * DIA_MS),
    };
  }
  const inicio = inicioDoMes(agora);
  const anteriorInicio = inicioDoMesAnterior(agora);
  // Compara com o mesmo trecho do mês passado, sem passar para o mês atual.
  const anteriorFim = new Date(
    Math.min(
      anteriorInicio.getTime() + (agora.getTime() - inicio.getTime()),
      inicio.getTime(),
    ),
  );
  return { inicio, fim: agora, anteriorInicio, anteriorFim };
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "Quarta, 11 nov" */
export function rotuloDia(instante: Date): string {
  const l = local(instante);
  const semana = capitalizar(fmtDiaSemana.format(l).split('-')[0]);
  return `${semana}, ${l.getUTCDate()} ${fmtMesCurto.format(l).replace('.', '')}`;
}

/** "qua 11" */
export function rotuloDiaCurto(instante: Date): string {
  const l = local(instante);
  const semana = fmtDiaSemanaCurto.format(l).replace('.', '');
  return `${semana} ${l.getUTCDate()}`;
}

/** "nov" */
export function mesCurto(instante: Date): string {
  return fmtMesCurto.format(local(instante)).replace('.', '');
}

/** "novembro" */
export function mesLongo(instante: Date): string {
  return fmtMesLongo.format(local(instante));
}

export function diaDoMes(instante: Date): number {
  return local(instante).getUTCDate();
}

export { HORA_MS, DIA_MS };
