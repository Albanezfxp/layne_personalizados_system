import type { Produto } from '../../types/produto'
import { categoriaDe, nomeCompleto } from './catalogo'

const LOJA = 'Layne Personalizados'

/**
 * JSON-LD (schema.org) do catálogo: lista de produtos com preço em R$.
 * Quando existirem páginas de produto e o domínio final, incluir `url` e `image` de cada item.
 */
export function jsonLdCatalogo(produtos: Produto[]): string {
  const dados = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Catálogo ${LOJA}`,
    numberOfItems: produtos.length,
    itemListElement: produtos.map((produto, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Product',
        name: nomeCompleto(produto),
        sku: produto.sku,
        description: produto.descricao,
        category: categoriaDe(produto.categoria).nome,
        color: produto.cores.map((cor) => cor.nome).join(', '),
        brand: { '@type': 'Brand', name: LOJA },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'BRL',
          price: (produto.precoCentavos / 100).toFixed(2),
          availability: 'https://schema.org/InStock',
        },
      },
    })),
  }
  // "<" escapado: o JSON vai dentro de <script> e os textos virão da planilha da Layne.
  return JSON.stringify(dados).replace(/</g, '\\u003c')
}
