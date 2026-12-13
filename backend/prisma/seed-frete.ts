/*
 * Carga inicial do frete: grupos e bairros atendidos.
 * Idempotente e conservadora: só CRIA o que falta. Nunca mexe em grupo, valor, prazo ou
 * bairro que já existe, para não desfazer o que a Layne ajustou no painel.
 *
 * ATENÇÃO (CLAUDE.md): escreve no banco. Só rodar com pedido explícito do Gabriel:
 *   npx tsx prisma/seed-frete.ts
 */
import { Prisma, PrismaClient } from '@prisma/client';
import {
  AREA_ENTREGA,
  GRUPOS_INICIAIS,
  grupoInicialDe,
} from '../src/catalogo-fixo/area-entrega.js';
import { normalizarNome } from '../src/modules/shipping-zones/normalizar-nome.js';

const prisma = new PrismaClient();

async function main() {
  await prisma.$transaction(async (tx) => {
    // 1. Grupos (um por nome; o nome é a chave desta carga)
    const grupoId = new Map<string, string>();
    for (const chave of new Set(AREA_ENTREGA.map(grupoInicialDe))) {
      const nome = GRUPOS_INICIAIS[chave];
      const exemplo = AREA_ENTREGA.find((b) => grupoInicialDe(b) === chave)!;
      const existente = await tx.shippingZone.findFirst({
        where: { name: nome },
      });
      const grupo =
        existente ??
        (await tx.shippingZone.create({
          data: {
            name: nome,
            fee: new Prisma.Decimal(exemplo.valor),
            aConfirmar: !!exemplo.aConfirmar,
          },
        }));
      grupoId.set(chave, grupo.id);
    }

    // 2. Bairros (chave: cidade + nome normalizado; um existente fica onde está)
    for (const b of AREA_ENTREGA) {
      await tx.shippingNeighborhood.upsert({
        where: {
          city_nameKey: { city: b.cidade, nameKey: normalizarNome(b.bairro) },
        },
        create: {
          city: b.cidade,
          name: b.bairro,
          nameKey: normalizarNome(b.bairro),
          zoneId: grupoId.get(grupoInicialDe(b))!,
        },
        update: {},
      });
    }
  });

  const [grupos, bairros] = await Promise.all([
    prisma.shippingZone.count(),
    prisma.shippingNeighborhood.count(),
  ]);
  console.log({ grupos, bairros });
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
