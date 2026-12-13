/*
 * Prepara o banco antes de o backend subir no Docker (serviço "init").
 * Aplica as migrations pendentes e só semeia o que estiver vazio, para nunca
 * sobrescrever produto, preço ou frete já cadastrado.
 */
import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

const rodar = (comando) => execSync(comando, { stdio: 'inherit' });

rodar('npx prisma migrate deploy');

const prisma = new PrismaClient();
const [produtos, gruposDeFrete] = await Promise.all([
  prisma.product.count(),
  prisma.shippingZone.count(),
]);
await prisma.$disconnect();

if (produtos === 0) rodar('npx tsx prisma/seed.ts');
if (gruposDeFrete === 0) rodar('npx tsx prisma/seed-frete.ts');
