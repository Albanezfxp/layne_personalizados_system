import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  StandardSchemaValidationPipe,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  createProductSchema,
  idParamSchema,
  listProductsQuerySchema,
  slugParamSchema,
  updateProductSchema,
  type CreateProductDto,
  type ListProductsQuery,
  type UpdateProductDto,
} from './products.schema.js';
import { ProductsService } from './products.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { ProdutosPainelService } from './produtos-painel.service.js';
import {
  atualizarProdutoPainelSchema,
  criarProdutoPainelSchema,
  type AtualizarProdutoPainelDto,
  type CriarProdutoPainelDto,
} from './produtos-painel.schema.js';

@Controller('products')
// Garante a validação mesmo sem pipe global (só valida parâmetros com schema).
@UsePipes(new StandardSchemaValidationPipe())
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly produtosPainel: ProdutosPainelService,
  ) {}

  @Get()
  findAll(
    @Query({ schema: listProductsQuerySchema }) query: ListProductsQuery,
  ) {
    return this.productsService.findAll(query);
  }

  /** Lista do painel com estoque e vendas (antes de ':id', que a capturaria). */
  @UseGuards(AuthGuard)
  @Get('painel')
  painel() {
    return this.produtosPainel.listar();
  }

  /** Salva no banco, pela primeira vez, um produto do catálogo fixo editado no painel. */
  @UseGuards(AuthGuard)
  @Post('painel')
  criarDoPainel(
    @Body({ schema: criarProdutoPainelSchema }) dto: CriarProdutoPainelDto,
  ) {
    return this.produtosPainel.criar(dto);
  }

  /** Formulário de edição do painel (produto e estoque das cores). */
  @UseGuards(AuthGuard)
  @Patch('painel/:id')
  atualizarDoPainel(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: atualizarProdutoPainelSchema })
    dto: AtualizarProdutoPainelDto,
  ) {
    return this.produtosPainel.atualizar(id, dto);
  }

  // Deve vir ANTES de ':id' para não ser capturada por ele.
  @Get('slug/:slug')
  findBySlug(@Param('slug', { schema: slugParamSchema }) slug: string) {
    return this.productsService.findBySlug(slug);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idParamSchema }) id: string) {
    return this.productsService.findOne(id);
  }

  @UseGuards(AuthGuard)
  @Post()
  create(@Body({ schema: createProductSchema }) dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @UseGuards(AuthGuard)
  @Patch(':id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateProductSchema }) dto: UpdateProductDto,
  ) {
    return this.productsService.update(id, dto);
  }

  @UseGuards(AuthGuard)
  @Delete(':id')
  remove(@Param('id', { schema: idParamSchema }) id: string) {
    return this.productsService.remove(id);
  }
}
