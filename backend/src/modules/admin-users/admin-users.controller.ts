import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  StandardSchemaValidationPipe,
  UsePipes,
  UseGuards,
} from '@nestjs/common';
import { AdminUsersService } from './admin-users.service.js';
import {
  createAdminUserSchema,
  idParamSchema,
  listAdminUsersQuerySchema,
  updateAdminUserSchema,
  type CreateAdminUserDto,
  type ListAdminUsersQuery,
  type UpdateAdminUserDto,
} from './admin-users.schema.js';
import { AuthGuard } from '../auth/auth.guard.js';

@UseGuards(AuthGuard)
@Controller('admin-users')
@UsePipes(new StandardSchemaValidationPipe())
export class AdminUsersController {
  constructor(private readonly service: AdminUsersService) {}

  @Get()
  findAll(
    @Query({ schema: listAdminUsersQuerySchema }) query: ListAdminUsersQuery,
  ) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body({ schema: createAdminUserSchema }) dto: CreateAdminUserDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateAdminUserSchema }) dto: UpdateAdminUserDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  remove(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.remove(id);
  }
}
