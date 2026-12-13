/** Compara nomes sem acento, caixa nem espaços extras ("João  Pessoa" = "joao pessoa"). */
export function normalizarNome(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export const CIDADES_ATENDIDAS = ['Cabedelo', 'João Pessoa'] as const;
export type CidadeAtendida = (typeof CIDADES_ATENDIDAS)[number];
