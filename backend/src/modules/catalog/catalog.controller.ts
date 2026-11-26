import { Controller, Get, Param } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';

/** Catálogo público, já no formato que o front usa. */
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  catalogo() {
    return this.catalogService.catalogo();
  }

  @Get(':slug')
  produto(@Param('slug') slug: string) {
    return this.catalogService.produto(slug);
  }
}
