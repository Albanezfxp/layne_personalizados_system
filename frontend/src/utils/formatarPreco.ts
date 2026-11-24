const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** 3990 vira "R$ 39,90". */
export function formatarPreco(centavos: number): string {
  return formatador.format(centavos / 100)
}

/** 3990 vira { moeda: "R$", valor: "39,90" }: para compor o símbolo menor que o número. */
export function partesDoPreco(centavos: number): { moeda: string; valor: string } {
  const partes = formatador.formatToParts(centavos / 100)
  const moeda = partes.find((p) => p.type === 'currency')?.value ?? 'R$'
  const valor = partes
    .filter((p) => p.type !== 'currency' && p.type !== 'literal')
    .map((p) => p.value)
    .join('')
  return { moeda, valor }
}
