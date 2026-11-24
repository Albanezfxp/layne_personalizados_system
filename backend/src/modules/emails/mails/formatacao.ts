const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** Formata valores do banco (Decimal/string/number) em R$. */
export function formatarReais(valor: { toString(): string } | number): string {
  return brl.format(Number(valor.toString()));
}

/** Número amigável do pedido: 1042 -> "LAY-1042". */
export function numeroPedido(numero: number): string {
  return `LAY-${numero}`;
}
