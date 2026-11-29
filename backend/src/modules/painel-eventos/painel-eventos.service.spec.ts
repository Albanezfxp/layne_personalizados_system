import type { MessageEvent } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  INTERVALO_PING_MS,
  PainelEventosService,
} from './painel-eventos.service.js';

describe('PainelEventosService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function conectar(service: PainelEventosService, validadeMs: number) {
    const recebidas: MessageEvent[] = [];
    const fim = vi.fn();
    const inscricao = service
      .fluxo(new Date(Date.now() + validadeMs))
      .subscribe({ next: (m) => recebidas.push(m), complete: fim });
    return { recebidas, fim, inscricao };
  }

  it('entrega o aviso a todas as conexões abertas, sem dados', () => {
    const service = new PainelEventosService();
    const a = conectar(service, 60_000);
    const b = conectar(service, 60_000);

    service.emitir('venda');
    service.emitir('fila');

    const esperado = [
      { type: 'venda', data: {} },
      { type: 'fila', data: {} },
    ];
    expect(a.recebidas).toEqual(esperado);
    expect(b.recebidas).toEqual(esperado);
  });

  it('leva no aviso a aba que causou a mudança', () => {
    const service = new PainelEventosService();
    const c = conectar(service, 60_000);

    service.emitir('fila', 'aba-1');

    expect(c.recebidas).toEqual([{ type: 'fila', data: { origem: 'aba-1' } }]);
  });

  it('não guarda aviso para quem conecta depois', () => {
    const service = new PainelEventosService();
    service.emitir('venda');
    expect(conectar(service, 60_000).recebidas).toEqual([]);
  });

  it('manda um ping por intervalo', () => {
    const service = new PainelEventosService();
    const c = conectar(service, 10 * INTERVALO_PING_MS);

    vi.advanceTimersByTime(2 * INTERVALO_PING_MS);

    expect(c.recebidas).toEqual([
      { type: 'ping', data: {} },
      { type: 'ping', data: {} },
    ]);
  });

  it('encerra a conexão quando o login vence', () => {
    const service = new PainelEventosService();
    const c = conectar(service, 10_000);

    vi.advanceTimersByTime(9_999);
    expect(c.fim).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(c.fim).toHaveBeenCalled();

    service.emitir('venda');
    expect(c.recebidas).toEqual([]);
  });

  it('não encerra na hora um login com validade maior que o limite do timer', () => {
    const service = new PainelEventosService();
    const c = conectar(service, 60 * 24 * 60 * 60 * 1000);

    vi.advanceTimersByTime(1_000);

    expect(c.fim).not.toHaveBeenCalled();
    c.inscricao.unsubscribe();
  });
});
