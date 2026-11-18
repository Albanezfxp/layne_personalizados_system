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
  UsePipes,
} from '@nestjs/common';
import { ArtApprovalsService } from './art-approvals.service.js';
import {
  createArtApprovalSchema,
  idParamSchema,
  listArtApprovalsQuerySchema,
  respondArtApprovalSchema,
  updateArtApprovalSchema,
  type CreateArtApprovalDto,
  type ListArtApprovalsQuery,
  type RespondArtApprovalDto,
  type UpdateArtApprovalDto,
} from './art-approvals.schema.js';

@Controller('art-approvals')
@UsePipes(new StandardSchemaValidationPipe())
export class ArtApprovalsController {
  constructor(private readonly service: ArtApprovalsService) {}

  @Get()
  findAll(
    @Query({ schema: listArtApprovalsQuerySchema })
    query: ListArtApprovalsQuery,
  ) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body({ schema: createArtApprovalSchema }) dto: CreateArtApprovalDto) {
    return this.service.create(dto);
  }

  // Rota específica declarada antes de PATCH :id.
  @Patch(':id/respond')
  respond(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: respondArtApprovalSchema }) dto: RespondArtApprovalDto,
  ) {
    return this.service.respond(id, dto);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateArtApprovalSchema }) dto: UpdateArtApprovalDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.remove(id);
  }
}
