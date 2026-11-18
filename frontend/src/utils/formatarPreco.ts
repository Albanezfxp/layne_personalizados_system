const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** 3990 vira "R$ 39,90". */
export function formatarPreco(centavos: number): string {
  return formatador.format(centavos / 100)
}
