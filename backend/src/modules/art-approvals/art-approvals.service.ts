import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import {
  buildPaginated,
  toSkipTake,
} from '../../common/pagination/pagination.js';
import type {
  CreateArtApprovalDto,
  ListArtApprovalsQuery,
  RespondArtApprovalDto,
  UpdateArtApprovalDto,
} from './art-approvals.schema.js';

@Injectable()
export class ArtApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  // Traduz erros conhecidos do Prisma para exceções HTTP.
  private handleError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') {
        throw new NotFoundException('Aprovação de arte não encontrada.');
      }
      if (error.code === 'P2002') {
        throw new ConflictException('Já existe um registro com esses dados.');
      }
      if (error.code === 'P2003') {
        throw new BadRequestException('Personalização informada não existe.');
      }
    }
    throw error;
  }

  async findAll(query: ListArtApprovalsQuery) {
    const args = {
      where: {
        ...(query.customizationId && {
          customizationId: query.customizationId,
        }),
        ...(query.status && { status: query.status }),
      },
      orderBy: { sentAt: 'desc' },
    } satisfies Prisma.ArtApprovalFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.artApproval.findMany({ ...args, ...toSkipTake(query) }),
      this.prisma.artApproval.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const item = await this.prisma.artApproval.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Aprovação de arte não encontrada.');
    return item;
  }

  async create(dto: CreateArtApprovalDto) {
    try {
      return await this.prisma.artApproval.create({
        data: {
          customizationId: dto.customizationId,
          adminMessage: dto.adminMessage ?? null,
        },
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  async update(id: string, dto: UpdateArtApprovalDto) {
    try {
      return await this.prisma.artApproval.update({
        where: { id },
        data: {
          ...(dto.customizationId !== undefined && {
            customizationId: dto.customizationId,
          }),
          ...(dto.adminMessage !== undefined && {
            adminMessage: dto.adminMessage,
          }),
        },
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  // Resposta do cliente: só vale enquanto a prova está PENDENTE.
  async respond(id: string, dto: RespondArtApprovalDto) {
    const current = await this.findOne(id);
    if (current.status !== 'PENDENTE') {
      throw new ConflictException('Esta prova já foi respondida');
    }
    // updateMany com filtro de status evita corrida entre respostas simultâneas.
    const result = await this.prisma.artApproval.updateMany({
      where: { id, status: 'PENDENTE' },
      data: {
        status: dto.status,
        customerComment: dto.customerComment ?? null,
        respondedAt: new Date(),
      },
    });
    if (result.count === 0) {
      throw new ConflictException('Esta prova já foi respondida');
    }
    return this.findOne(id);
  }

  async remove(id: string) {
    try {
      return await this.prisma.artApproval.delete({ where: { id } });
    } catch (error) {
      this.handleError(error);
    }
  }
}
