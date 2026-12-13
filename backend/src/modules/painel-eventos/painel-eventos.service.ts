import { Injectable, type MessageEvent } from '@nestjs/common';
import {
  interval,
  map,
  merge,
  Subject,
  takeUntil,
  timer,
  type Observable,
} from 'rxjs';

/** `venda`: um pagamento foi confirmado. `fila`: o status de um pedido mudou. */
export type TipoEventoPainel = 'venda' | 'fila';

interface Aviso {
  tipo: TipoEventoPainel;
  /** Aba do painel que causou a mudança, quando foi uma delas. */
  origem?: string;
}

/** Menor que o tempo limite dos proxies (60s no Nginx) para a conexão não cair parada. */
export const INTERVALO_PING_MS = 25_000;
/** Maior espera que o timer do Node aceita (pouco mais de 24 dias). */
const MAIOR_ESPERA_MS = 2_147_000_000;

/**
 * Avisos em tempo real para o painel (`GET /dashboard/eventos`). O canal fica na
 * memória deste processo: o backend precisa rodar em um processo só.
 * O aviso não leva dados do pedido; o painel busca o que mudou pelas rotas normais.
 */
@Injectable()
export class PainelEventosService {
  private readonly canal = new Subject<Aviso>();

  /** Entrega a todos os painéis conectados; quem está fora não recebe depois. */
  emitir(tipo: TipoEventoPainel, origem?: string): void {
    this.canal.next({ tipo, origem });
  }

  /** Mensagens de uma conexão. Termina quando o login vence (`expiraEm`). */
  fluxo(expiraEm: Date): Observable<MessageEvent> {
    const restante = Math.min(
      Math.max(expiraEm.getTime() - Date.now(), 0),
      MAIOR_ESPERA_MS,
    );
    const avisos$ = this.canal.pipe(
      map(({ tipo, origem }) => ({
        type: tipo,
        data: origem ? { origem } : {},
      })),
    );
    const ping$ = interval(INTERVALO_PING_MS).pipe(
      map(() => ({ type: 'ping', data: {} })),
    );
    return merge(avisos$, ping$).pipe(takeUntil(timer(restante)));
  }
}
