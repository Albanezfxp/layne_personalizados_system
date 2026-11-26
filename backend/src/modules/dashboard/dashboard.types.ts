/*
 * Contrato da API do painel. Espelha frontend/src/features/admin/tipos.ts:
 * se um mudar, o outro muda junto.
 */

export type StatusPedido =
  | 'RECEBIDO'
  | 'AGUARDANDO_APROVACAO'
  | 'EM_PRODUCAO'
  | 'PRONTO'
  | 'ENTREGUE';
export type StatusEmAberto = Exclude<StatusPedido, 'ENTREGUE'>;
export type TipoEntrega = 'RETIRADA' | 'ENTREGA';
export type Tom = 'rosa' | 'azul' | 'roxo' | 'amarelo';

export interface Indicador {
  id: string;
  rotulo: string;
  /** Centavos quando `formato` é "moeda". */
  valor: number;
  formato: 'moeda' | 'numero';
  apoio: string;
  icone: 'dinheiro' | 'pedidos' | 'ticket' | 'producao';
  tom: Tom;
}

export interface PontoVendas {
  rotuloEixo?: string;
  rotuloDica: string;
  valorCentavos: number;
  pedidos: number;
}

export interface SerieVendas {
  titulo: string;
  descricao: string;
  pontos: PontoVendas[];
  ultimoParcial: boolean;
  rotuloParcial: string;
}

export interface ContagemStatus {
  status: StatusPedido;
  quantidade: number;
}

export interface PedidoFila {
  /** Id do pedido, para abrir a ficha (GET /orders/:id). */
  id: string;
  numero: string;
  cliente: string;
  produto: string;
  quantidade: number;
  entrega: TipoEntrega;
  status: StatusEmAberto;
  /** aaaa-mm-dd. Null quando o pedido não tem prazo estimado (ver DashboardService). */
  prazo: string | null;
  /** Id do ArtFile PREVIEW do 1º item personalizado (miniatura da fila). Null se não houver. */
  previewId: string | null;
}

export interface Alerta {
  id: string;
  titulo: string;
  apoio: string;
  quantidade: number;
  href: string;
  icone: 'pix' | 'estoque' | 'alerta';
  tom: Tom;
}

export interface VisaoGeral {
  indicadores: Indicador[];
  vendas: SerieVendas;
  status: ContagemStatus[];
  fila: PedidoFila[];
  alertas: Alerta[];
}

export interface ContadoresMenu {
  producao: number;
  estoque: number;
}
