import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service.js';
import {
  buildPaginated,
  toSkipTake,
} from '../../common/pagination/pagination.js';
import type {
  CreateAdminUserDto,
  ListAdminUsersQuery,
  UpdateAdminUserDto,
} from './admin-users.schema.js';

// Nunca expor passwordHash.
const safeSelect = {
  id: true,
  email: true,
  createdAt: true,
} satisfies Prisma.AdminUserSelect;

const KEY_LEN = 64;

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LEN, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16);
    const hash = await scryptAsync(password, salt);
    return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
  }

  private async checkPassword(
    password: string,
    stored: string,
  ): Promise<boolean> {
    const [scheme, saltHex, hashHex] = stored.split('$');
    if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
    const expected = Buffer.from(hashHex, 'hex');
    const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'));
    return (
      expected.length === actual.length && timingSafeEqual(expected, actual)
    );
  }

  private handleError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') {
        throw new NotFoundException('Usuário administrador não encontrado');
      }
      if (error.code === 'P2002') {
        throw new ConflictException(
          'Já existe um administrador com este e-mail',
        );
      }
      if (error.code === 'P2003') {
        throw new BadRequestException('Referência inválida');
      }
    }
    throw error;
  }

  async findAll(query: ListAdminUsersQuery) {
    const [data, total] = await this.prisma.$transaction([
      this.prisma.adminUser.findMany({
        select: safeSelect,
        orderBy: { createdAt: 'desc' },
        ...toSkipTake(query),
      }),
      this.prisma.adminUser.count(),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const user = await this.prisma.adminUser.findUnique({
      where: { id },
      select: safeSelect,
    });
    if (!user)
      throw new NotFoundException('Usuário administrador não encontrado');
    return user;
  }

  async create(dto: CreateAdminUserDto) {
    const passwordHash = await this.hashPassword(dto.password);
    try {
      return await this.prisma.adminUser.create({
        data: { email: dto.email, passwordHash },
        select: safeSelect,
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async update(id: string, dto: UpdateAdminUserDto) {
    const data: Prisma.AdminUserUpdateInput = {};
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.password !== undefined) {
      data.passwordHash = await this.hashPassword(dto.password);
    }
    try {
      return await this.prisma.adminUser.update({
        where: { id },
        data,
        select: safeSelect,
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.adminUser.delete({
        where: { id },
        select: safeSelect,
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  /** Para o módulo de auth: retorna o usuário sem hash, ou null se inválido. */
  async verifyPassword(email: string, password: string) {
    const user = await this.prisma.adminUser.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user) return null;
    if (!(await this.checkPassword(password, user.passwordHash))) return null;
    return { id: user.id, email: user.email, createdAt: user.createdAt };
  }
}
