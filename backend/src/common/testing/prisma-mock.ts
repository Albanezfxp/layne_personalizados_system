import { Prisma } from '@prisma/client';
import { vi } from 'vitest';

/** Cria um erro conhecido do Prisma (P2002, P2025, P2003...) para testes. */
export function prismaError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('erro simulado', {
    code,
    clientVersion: 'test',
  });
}

/**
 * Cria um delegate de model com as operações usadas pelos services mockadas.
 * Nenhum acesso real ao banco acontece nos testes.
 */
export function modelMock() {
  return {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
    upsert: vi.fn(),
  };
}
