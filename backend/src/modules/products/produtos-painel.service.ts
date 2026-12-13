import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import {
  CATEGORIAS,
  CORES,
  ESTOQUE_INICIAL,
  PRODUTOS as CATALOGO_FIXO,
  templateDe,
  variantesDe,
  type ProdutoSeed,
} from '../../catalogo-fixo/catalogo.js';
import { paraCentavos } from '../catalog/catalog.mapper.js';
import type {
  AtualizarProdutoPainelDto,
  CriarProdutoPainelDto,
} from './produtos-painel.schema.js';

/** Janela das vendas mostradas na lista de produtos do painel. */
export const DIAS_VENDAS_PAINEL = 30;

type Destaque = 'MAIS_VENDIDO' | 'NOVO';

export interface VariantePainel {
  /** null enquanto o produto só existe no catálogo fixo. */
  id: string | null;
  cor: { slug: string; nome: string; hex: string } | null;
  opcao: string | null;
  estoque: number;
  ativa: boolean;
}

/** Linha da lista de produtos do painel. */
export interface ProdutoPainel {
  /** null enquanto o produto só existe no catálogo fixo (salvar cria com POST). */
  id: string | null;
  noBanco: boolean;
  nome: string;
  sku: string | null;
  slug: string;
  artKey: string;
  capacidade: string | null;
  descricao: string | null;
  categoria: { slug: string; nome: string } | null;
  destaque: Destaque | null;
  /** Nome da opção além da cor ("Modelo do celular"), quando há. */
  rotuloOpcao: string | null;
  precoCentavos: number;
  ativo: boolean;
  /** Soma do estoque das variantes ativas. */
  estoque: number;
  /** Sob demanda: sem limite de quantidade; o estoque acima é ignorado. */
  sobDemanda: boolean;
  /** Unidades em pedidos pagos nos últimos DIAS_VENDAS_PAINEL dias. */
  vendidos: number;
  personalizavel: boolean;
  /** Tem ao menos uma foto real cadastrada. */
  temFoto: boolean;
  /** Tem molde (template) do editor 2D. */
  temMolde: boolean;
  variantes: VariantePainel[];
  impressao: { larguraMm: number; alturaMm: number; modo: string } | null;
}

export interface RespostaPainel {
  produtos: ProdutoPainel[];
  categorias: Array<{ slug: string; nome: string }>;
}

/** Nome comparável: sem diferença de maiúsculas e espaços repetidos. */
function normalizarNome(nome: string): string {
  return nome.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

const centavosParaDecimal = (centavos: number) =>
  new Prisma.Decimal(centavos).dividedBy(100);

const COR_FIXA = new Map(CORES.map((c) => [c.slug, c]));
const CATEGORIA_FIXA = new Map(CATEGORIAS.map((c) => [c.slug, c]));

/**
 * Personalizáveis do catálogo fixo que a loja mostra. Os prontos (carregadores, capinhas...)
 * ficam de fora: estão ocultos na loja e foram retirados do banco.
 */
const CATALOGO_EDITAVEL = CATALOGO_FIXO.filter((p) => p.isCustomizable);

/** Produto do catálogo fixo como linha do painel, antes de existir no banco. */
function linhaDoCatalogo(p: ProdutoSeed): ProdutoPainel {
  const variantes = variantesDe(p).map((v) => {
    const cor = COR_FIXA.get(v.cor);
    return {
      id: null,
      cor: cor ? { slug: cor.slug, nome: cor.name, hex: cor.hex } : null,
      opcao: v.size,
      estoque: ESTOQUE_INICIAL,
      ativa: true,
    };
  });
  const tpl = templateDe(p);
  const categoria = CATEGORIA_FIXA.get(p.categoria);
  return {
    id: null,
    noBanco: false,
    nome: p.name,
    sku: p.sku,
    slug: p.slug,
    artKey: p.artKey,
    capacidade: p.capacity,
    descricao: p.description,
    categoria: categoria
      ? { slug: categoria.slug, nome: categoria.name }
      : null,
    destaque: p.highlight,
    rotuloOpcao: p.variantLabel,
    precoCentavos: paraCentavos(p.basePrice),
    ativo: true,
    estoque: variantes.reduce((t, v) => t + v.estoque, 0),
    sobDemanda: false,
    vendidos: 0,
    personalizavel: p.isCustomizable,
    temFoto: false,
    temMolde: tpl !== null,
    variantes,
    impressao: tpl
      ? {
          larguraMm: tpl.printWidthMm,
          alturaMm: tpl.printHeightMm,
          modo: tpl.areaMode,
        }
      : null,
  };
}

/**
 * Produtos do painel: lista (banco + catálogo fixo), criação de um produto do catálogo fixo
 * no banco (POST) e atualização do formulário de edição (PATCH).
 */
@Injectable()
export class ProdutosPainelService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Todos os produtos do banco (ativos ou não) com estoque somado e unidades vendidas em
   * pedidos pagos na janela, mais os personalizáveis do catálogo fixo que ainda não estão
   * no banco (casados pelo SKU). Só leitura.
   */
  async listar(agora = new Date()): Promise<RespostaPainel> {
    const desde = new Date(agora.getTime() - DIAS_VENDAS_PAINEL * 86_400_000);
    const [produtos, vendas, categorias] = await Promise.all([
      this.prisma.product.findMany({
        orderBy: [{ position: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          slug: true,
          externalCode: true,
          artKey: true,
          capacity: true,
          description: true,
          highlight: true,
          variantLabel: true,
          basePrice: true,
          active: true,
          isCustomizable: true,
          onDemand: true,
          category: { select: { slug: true, name: true } },
          variants: {
            orderBy: [{ color: { order: 'asc' } }, { size: 'asc' }],
            select: {
              id: true,
              stock: true,
              active: true,
              size: true,
              color: { select: { slug: true, name: true, hex: true } },
            },
          },
          designTemplates: {
            orderBy: { name: 'asc' },
            take: 1,
            select: { printWidthMm: true, printHeightMm: true, areaMode: true },
          },
          _count: { select: { images: true } },
        },
      }),
      // Itens pagos na janela. Nem todo item guarda a variante (variantId vazio):
      // esses são casados pelo nome do produto gravado no pedido.
      this.prisma.orderItem.groupBy({
        by: ['variantId', 'productName'],
        where: {
          order: { paymentStatus: 'PAGO', createdAt: { gte: desde } },
        },
        _sum: { quantity: true },
      }),
      this.prisma.category.findMany({
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
        select: { slug: true, name: true },
      }),
    ]);

    const produtoDaVariante = new Map(
      produtos.flatMap((p) => p.variants.map((v) => [v.id, p.id] as const)),
    );
    // O nome no pedido pode vir com a capacidade ("Caneca de porcelana 325 ml").
    const produtoDoNome = new Map<string, string>();
    const registrarNome = (nome: string, capacidade: string | null, id: string) => {
      produtoDoNome.set(normalizarNome(nome), id);
      if (capacidade) {
        produtoDoNome.set(normalizarNome(`${nome} ${capacidade}`), id);
      }
    };
    for (const p of produtos) {
      registrarNome(p.name, p.capacity, p.id);
      // Pedidos antigos guardam o nome do catálogo; renomear no painel não pode apagar essas vendas.
      const original = CATALOGO_FIXO.find(
        (c) => c.sku === p.externalCode || c.slug === p.slug,
      );
      if (original) registrarNome(original.name, original.capacity, p.id);
    }

    const vendidos = new Map<string, number>();
    for (const v of vendas) {
      const id =
        (v.variantId && produtoDaVariante.get(v.variantId)) ??
        produtoDoNome.get(normalizarNome(v.productName));
      if (id)
        vendidos.set(id, (vendidos.get(id) ?? 0) + (v._sum.quantity ?? 0));
    }

    const doBanco: ProdutoPainel[] = produtos.map((p) => {
      const tpl = p.designTemplates[0];
      return {
        id: p.id,
        noBanco: true,
        nome: p.name,
        sku: p.externalCode,
        slug: p.slug,
        artKey: p.artKey,
        capacidade: p.capacity,
        descricao: p.description,
        categoria: { slug: p.category.slug, nome: p.category.name },
        destaque: p.highlight,
        rotuloOpcao: p.variantLabel,
        precoCentavos: paraCentavos(p.basePrice),
        ativo: p.active,
        estoque: p.variants
          .filter((v) => v.active)
          .reduce((t, v) => t + v.stock, 0),
        sobDemanda: p.onDemand,
        vendidos: vendidos.get(p.id) ?? 0,
        personalizavel: p.isCustomizable,
        temFoto: p._count.images > 0,
        temMolde: tpl !== undefined,
        variantes: p.variants.map((v) => ({
          id: v.id,
          cor: v.color
            ? { slug: v.color.slug, nome: v.color.name, hex: v.color.hex }
            : null,
          opcao: v.size,
          estoque: v.stock,
          ativa: v.active,
        })),
        impressao: tpl
          ? {
              larguraMm: tpl.printWidthMm,
              alturaMm: tpl.printHeightMm,
              modo: tpl.areaMode,
            }
          : null,
      };
    });

    const noBanco = new Set(
      produtos.flatMap((p) => [p.externalCode, p.slug]).filter(Boolean),
    );
    const soNoCatalogo = CATALOGO_EDITAVEL.filter(
      (p) => !noBanco.has(p.sku) && !noBanco.has(p.slug),
    ).map(linhaDoCatalogo);

    return {
      produtos: [...doBanco, ...soNoCatalogo],
      categorias: categorias.map((c) => ({ slug: c.slug, nome: c.name })),
    };
  }

  /**
   * Cria no banco um produto do catálogo fixo (casado pelo SKU) com os dados do formulário.
   * A silhueta SVG (artKey), as cores, as variantes e o molde do editor vêm do catálogo fixo;
   * tudo é gravado numa transação.
   */
  async criar(dto: CriarProdutoPainelDto) {
    const base = CATALOGO_EDITAVEL.find((p) => p.sku === dto.sku);
    if (!base) {
      throw new NotFoundException('Este produto não está no catálogo da loja.');
    }

    return this.prisma.$transaction(async (tx) => {
      const existente = await tx.product.findFirst({
        where: { OR: [{ externalCode: base.sku }, { slug: base.slug }] },
        select: { id: true },
      });
      if (existente) {
        throw new ConflictException(
          'Este produto já foi salvo. Recarregue a lista e edite de novo.',
        );
      }

      const categoria = await tx.category.findUnique({
        where: { slug: dto.categoria },
        select: { id: true },
      });
      if (!categoria)
        throw new BadRequestException('Categoria não encontrada.');

      const cores = await tx.color.findMany({
        where: { slug: { in: base.cores } },
        select: { id: true, slug: true },
      });
      const corId = new Map(cores.map((c) => [c.slug, c.id]));
      const faltando = base.cores.filter((c) => !corId.has(c));
      if (faltando.length) {
        throw new BadRequestException(
          `Cores do produto não cadastradas: ${faltando.join(', ')}.`,
        );
      }

      const estoqueDe = (cor: string, opcao: string | null) =>
        dto.variantes.find((v) => v.cor === cor && v.opcao === opcao)
          ?.estoque ?? ESTOQUE_INICIAL;

      const produto = await tx.product.create({
        data: {
          slug: base.slug,
          externalCode: base.sku,
          artKey: base.artKey,
          isCustomizable: base.isCustomizable,
          variantLabel: base.variantLabel,
          position: CATALOGO_FIXO.indexOf(base),
          name: dto.nome,
          basePrice: centavosParaDecimal(dto.precoCentavos),
          capacity: dto.capacidade,
          description: dto.descricao,
          highlight: dto.destaque,
          onDemand: dto.sobDemanda ?? false,
          categoryId: categoria.id,
          variants: {
            create: variantesDe(base).map((v) => ({
              colorId: corId.get(v.cor)!,
              size: v.size,
              stock: estoqueDe(v.cor, v.size),
            })),
          },
        },
        select: { id: true },
      });

      const tpl = templateDe(base);
      if (tpl) {
        await tx.designTemplate.create({
          data: { productId: produto.id, ...tpl },
        });
      }

      return produto;
    });
  }

  /** Grava o formulário de edição de um produto que já está no banco, numa transação. */
  async atualizar(id: string, dto: AtualizarProdutoPainelDto) {
    return this.prisma.$transaction(async (tx) => {
      const produto = await tx.product.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!produto) throw new NotFoundException('Produto não encontrado.');

      const categoria = await tx.category.findUnique({
        where: { slug: dto.categoria },
        select: { id: true },
      });
      if (!categoria)
        throw new BadRequestException('Categoria não encontrada.');

      await tx.product.update({
        where: { id },
        data: {
          name: dto.nome,
          basePrice: centavosParaDecimal(dto.precoCentavos),
          capacity: dto.capacidade,
          description: dto.descricao,
          highlight: dto.destaque,
          // Ausente = não muda (o formulário do painel sempre manda).
          ...(dto.sobDemanda !== undefined && { onDemand: dto.sobDemanda }),
          categoryId: categoria.id,
        },
      });

      for (const v of dto.variantes) {
        // productId no filtro: uma variante de outro produto não é alterada.
        const { count } = await tx.productVariant.updateMany({
          where: { id: v.id, productId: id },
          data: { stock: v.estoque },
        });
        if (count === 0) {
          throw new BadRequestException('Uma das cores não é deste produto.');
        }
      }

      return { id };
    });
  }
}
