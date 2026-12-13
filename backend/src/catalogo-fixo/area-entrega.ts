/*
 * Carga inicial da área de entrega da Layne: Cabedelo e João Pessoa/PB.
 * Só alimenta o seed (prisma/seed-frete.ts); o checkout lê o banco.
 * Valores informados em 26/11/2026. Os marcados com `aConfirmar` ainda precisam do aval da Layne.
 *
 * Fontes dos nomes: lista de bairros de Cabedelo (Lei municipal 1.540/2011) e de João Pessoa
 * (Wikipédia); a ordem norte-sul de Cabedelo veio do OpenStreetMap.
 */

export interface BairroAtendido {
  cidade: 'Cabedelo' | 'João Pessoa';
  bairro: string;
  /** Valor do frete em reais, como string decimal. */
  valor: string;
  aConfirmar?: boolean;
}

const cabedelo = (
  valor: string,
  bairros: string[],
  aConfirmar = false,
): BairroAtendido[] =>
  bairros.map((bairro) => ({
    cidade: 'Cabedelo',
    bairro,
    valor,
    ...(aConfirmar && { aConfirmar }),
  }));

/** João Pessoa: "a partir de" R$ 10,00 até a Layne informar os valores reais. */
const VALOR_JOAO_PESSOA = '10.00';

const BAIRROS_JOAO_PESSOA = [
  'Aeroclube',
  'Água Fria',
  'Altiplano',
  'Alto do Céu',
  'Alto do Mateus',
  'Anatólia',
  'Bancários',
  'Barra de Gramame',
  'Bessa',
  'Brisamar',
  'Cabo Branco',
  'Castelo Branco',
  'Centro',
  'Cidade dos Colibris',
  'Costa do Sol',
  'Costa e Silva',
  'Cristo Redentor',
  'Cruz das Armas',
  'Cuiá',
  'Distrito Industrial',
  'Ernâni Sátiro',
  'Ernesto Geisel',
  'Estados',
  'Expedicionários',
  'Funcionários',
  'Gramame',
  'Grotão',
  'Ilha do Bispo',
  'Indústrias',
  'Ipês',
  'Jaguaribe',
  'Jardim Cidade Universitária',
  'Jardim Oceania',
  'Jardim São Paulo',
  'Jardim Veneza',
  'João Agripino',
  'João Paulo II',
  'José Américo',
  'Manaíra',
  'Mandacaru',
  'Mangabeira',
  'Miramar',
  'Muçumagro',
  'Mumbaba',
  'Mussuré',
  'Oitizeiro',
  'Padre Zé',
  'Paratibe',
  'Pedro Gondim',
  'Penha',
  'Planalto da Boa Esperança',
  'Ponta do Seixas',
  'Portal do Sol',
  'Róger',
  'São José',
  'Tambaú',
  'Tambauzinho',
  'Tambiá',
  'Torre',
  'Treze de Maio',
  'Trincheiras',
  'Valentina de Figueiredo',
  'Varadouro',
  'Varjão',
];

export const AREA_ENTREGA: readonly BairroAtendido[] = [
  // Região central de Cabedelo (ao norte de Camboinha).
  ...cabedelo('5.00', [
    'Areia Dourada',
    'Camalaú',
    'Centro',
    'Formosa',
    'Jardim Brasília',
    'Jardim Manguinhos',
    'Monte Castelo',
    'Ponta de Matos',
    'Santa Catarina',
  ]),
  // De Camboinha até o Poço.
  ...cabedelo('6.00', [
    'Camboinha',
    'Jardim Camboinha',
    'Poço',
    'Recanto do Poço',
  ]),
  // Depois do Poço até Intermares e Jacaré.
  ...cabedelo('8.00', [
    'Intermares',
    'Jacaré',
    'Ponta de Campina',
    'Portal do Poço',
  ]),
  // Fora das faixas informadas: assumidos em R$ 8,00.
  ...cabedelo(
    '8.00',
    [
      'Amazônia Park',
      'Jardim América',
      'Morada Nova',
      'Parque Esperança',
      'Parque Verde',
      'Renascer',
      'Salinas',
    ],
    true,
  ),
  ...BAIRROS_JOAO_PESSOA.map<BairroAtendido>((bairro) => ({
    cidade: 'João Pessoa',
    bairro,
    valor: VALOR_JOAO_PESSOA,
    aConfirmar: true,
  })),
];

/**
 * Grupos de frete da carga inicial: bairros com o mesmo valor (e a mesma situação) andam juntos.
 * Chave: cidade | valor | aConfirmar. Depois do seed, quem manda é o painel (aba Frete e retirada).
 */
export const GRUPOS_INICIAIS: Record<string, string> = {
  'Cabedelo|5.00|ok': 'Região central',
  'Cabedelo|6.00|ok': 'Camboinha ao Poço',
  'Cabedelo|8.00|ok': 'Depois do Poço',
  'Cabedelo|8.00|confirmar': 'Demais bairros de Cabedelo',
  'João Pessoa|10.00|confirmar': 'João Pessoa',
};

export function grupoInicialDe(b: BairroAtendido): string {
  return `${b.cidade}|${b.valor}|${b.aConfirmar ? 'confirmar' : 'ok'}`;
}
