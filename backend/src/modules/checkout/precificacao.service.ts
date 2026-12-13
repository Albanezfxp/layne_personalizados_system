import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';

/** Linha da sacola como o front envia: só identificadores e quantidade, nunca preço. */
export interface ItemParaPrecificar {
  /** Slug do produto (o `id` que o front usa). */
  produto: string;
  /** Slug da cor. */
  cor: string;
  /** Opção da variação (ProductVariant.size) ou null. */
  opcao: string | null;
  quantidade: number;
}

export interface ItemPrecificado {
  variantId: string;
  productName: string;
  variantName: string | null;
  /** Decimal com 2 casas, ex.: "25.90". */
  unitPrice: string;
  totalPrice: string;
}

export interface Precificacao {
  /** Na mesma ordem da entrada. */
  itens: ItemPrecificado[];
  subtotal: string;
}

const INDISPONIVEL =
  'Um item da sacola não está mais disponível. Atualize a sacola.';

/**
 * Calcula preços a partir do banco. Regra atual da loja: unitário = Product.basePrice,
 * linha = unitário × quantidade, subtotal = soma das linhas.
 */
@Injectable()
export class PrecificacaoService {
  constructor(private readonly prisma: PrismaService) {}

  async calcular(entrada: ItemParaPrecificar[]): Promise<Precificacao> {
    if (entrada.length === 0) throw new BadRequestException(INDISPONIVEL);

    const slugs = [...new Set(entrada.map((i) => i.produto))];
    const produtos = await this.prisma.product.findMany({
      where: { slug: { in: slugs }, active: true },
      include: {
        variants: { where: { active: true }, include: { color: true } },
      },
    });
    const porSlug = new Map(produtos.map((p) => [p.slug, p]));

    const itens: ItemPrecificado[] = [];
    const pedidoPorVariante = new Map<string, number>();
    const checagens: { variantId: string; stock: number; nome: string }[] = [];
    let subtotal = new Prisma.Decimal(0);

    for (const item of entrada) {
      const produto = porSlug.get(item.produto);
      const variante = produto?.variants.find(
        (v) =>
          v.color?.slug === item.cor &&
          (item.opcao ?? null) === (v.size ?? null),
      );
      if (!produto || !variante) throw new BadRequestException(INDISPONIVEL);

      const productName = produto.capacity
        ? `${produto.name} ${produto.capacity}`
        : produto.name;
      const unit = new Prisma.Decimal(produto.basePrice);
      const linha = unit.times(item.quantidade);
      subtotal = subtotal.plus(linha);

      pedidoPorVariante.set(
        variante.id,
        (pedidoPorVariante.get(variante.id) ?? 0) + item.quantidade,
      );
      // Sob demanda: sem limite de quantidade, não entra na checagem de estoque.
      if (!produto.onDemand) {
        checagens.push({
          variantId: variante.id,
          stock: variante.stock,
          nome: productName,
        });
      }
      itens.push({
        variantId: variante.id,
        productName,
        variantName:
          [variante.color?.name, item.opcao].filter(Boolean).join(' / ') ||
          null,
        unitPrice: unit.toFixed(2),
        totalPrice: linha.toFixed(2),
      });
    }

    // Estoque comparado com a soma das linhas que caem na mesma variante.
    for (const c of checagens) {
      const total = pedidoPorVariante.get(c.variantId) ?? 0;
      if (total > c.stock) {
        throw new ConflictException(
          `Só restam ${Math.max(0, c.stock)} unidades de ${c.nome}.`,
        );
      }
    }

    return { itens, subtotal: subtotal.toFixed(2) };
  }
}
