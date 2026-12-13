/*
 * Contrato da API do painel. Espelha frontend/src/features/admin/tipos.ts:
 * se um mudar, o outro muda junto.
 */

export type StatusPedido =
  | 'RECEBIDO'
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
  /** Data e hora em que o pedido foi feito (ISO 8601). */
  criadoEm: string;
  /** Produto e variação do 1º item: sem arte, o painel mostra a foto dele. */
  primeiroItem: { productName: string; variantName: string | null } | null;
  /** Id do ArtFile PREVIEW do 1º item personalizado (miniatura da fila). Null se não houver. */
  previewId: string | null;
  /**
   * URL temporária da miniatura. Null sem preview, com falha no storage ou na
   * parte `fila-producao` do lote (ver DashboardService.lote).
   */
  previewUrl: string | null;
  /** Quando `previewUrl` vence (ISO 8601). Null junto com ela. */
  previewExpiraEm: string | null;
  /** Segundos que restam a `previewUrl`, no relógio do servidor. Null junto com ela. */
  previewValidaPorSegundos: number | null;
}

export interface Alerta {
  id: string;
  titulo: string;
  apoio: string;
  quantidade: number;
  href: string;
  icone: 'estoque' | 'alerta';
  tom: Tom;
}

/** Pedido com pagamento aprovado, avisado no sino do painel. */
export interface VendaRecente {
  /** Id do pedido, para abrir a ficha (GET /orders/:id). */
  id: string;
  numero: string;
  cliente: string;
  valorCentavos: number;
  /** Data e hora da aprovação do pagamento (ISO 8601). */
  pagoEm: string;
}

/** Produto no ranking de vendas do período (pelo nome gravado no item do pedido). */
export interface ProdutoVendido {
  nome: string;
  /** Unidades em pedidos pagos. */
  quantidade: number;
  /** Soma dos itens, sem frete. */
  valorCentavos: number;
}

export interface VisaoGeral {
  indicadores: Indicador[];
  vendas: SerieVendas;
  status: ContagemStatus[];
  fila: PedidoFila[];
  alertas: Alerta[];
  maisVendidos: ProdutoVendido[];
}

export interface ContadoresMenu {
  producao: number;
  estoque: number;
}

/** Resposta de `GET /dashboard/lote`: só vêm as partes pedidas em `incluir`. */
export interface LoteDashboard {
  visaoGeral?: VisaoGeral;
  vendasRecentes?: VendaRecente[];
  filaProducao?: PedidoFila[];
  contadoresMenu?: ContadoresMenu;
}
