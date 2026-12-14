/*
 * Dados FICTÍCIOS para a demonstração (branch demo): clientes e pedidos dos últimos 90 dias,
 * usando os produtos, variantes e bairros já cadastrados no banco.
 * Não roda duas vezes e só aceita banco do Neon:
 *   DEMO_SEED=1 DATABASE_URL=<neon> npx tsx prisma/seed-demo.ts
 */
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  PrismaClient,
} from '@prisma/client';

const prisma = new PrismaClient();
const DOMINIO = 'demo.example.com';
const TOTAL_PEDIDOS = 70;
const HORA = 3_600_000;
const DIA = 24 * HORA;

// Gerador determinístico: a mesma carga sai igual em qualquer máquina.
let semente = 2026;
const acaso = () => (semente = (semente * 48271) % 2147483647) / 2147483647;
const inteiro = (min: number, max: number) =>
  min + Math.floor(acaso() * (max - min + 1));
const um = <T>(lista: T[]) => lista[inteiro(0, lista.length - 1)];

const NOMES = [
  'Ana Beatriz Lima', 'Bruno Carvalho', 'Camila Nóbrega', 'Daniel Araújo',
  'Eduarda Medeiros', 'Felipe Dantas', 'Gabriela Souto', 'Heitor Ramalho',
  'Isabela Coutinho', 'João Pedro Leite', 'Karina Farias', 'Lucas Figueiredo',
  'Mariana Queiroga', 'Nicolas Brito', 'Olívia Pessoa', 'Paulo Henrique Sá',
  'Rafaela Montenegro', 'Samuel Torres', 'Tainá Vasconcelos', 'Vitor Holanda',
  'Yasmin Cavalcanti', 'Larissa Gouveia', 'Matheus Rolim', 'Priscila Amorim',
  'Renata Fialho', 'Sérgio Maroja', 'Júlia Barreto', 'Thiago Espínola',
];

const TEXTOS = [
  'Feliz aniversário, mãe!', 'Melhor professora do mundo', 'Time da firma 2026',
  'Amo você', 'Dr. Rafael — Cardiologia', 'Casamento Ana & João', 'Vovó coruja',
  'Formandos de Enfermagem', 'Para o melhor pai', 'Boas festas!',
];

const OBSERVACOES = [
  'Fundo branco, por favor.', 'Letra cursiva se possível.',
  'É presente: caprichar na embalagem.', 'Centralizar o texto.', null, null,
];

function emailDe(nome: string) {
  const usuario = nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .trim()
    .replace(/ +/g, '.');
  return `${usuario}@${DOMINIO}`;
}

/** Idade do pedido em dias: concentra vendas recentes para o painel ter movimento. */
function idadeEmDias(i: number) {
  if (i < 4) return 0;
  if (i < 16) return inteiro(1, 6);
  if (i < 36) return inteiro(7, 29);
  return inteiro(30, 89);
}

/** Quanto mais antigo, mais adiantado na produção. */
function statusPara(idade: number): OrderStatus {
  if (idade === 0) return 'RECEBIDO';
  if (idade <= 3) return um(['RECEBIDO', 'RECEBIDO', 'EM_PRODUCAO']);
  if (idade <= 8) return um(['EM_PRODUCAO', 'EM_PRODUCAO', 'PRONTO', 'ENTREGUE']);
  if (idade <= 14) return um(['PRONTO', 'ENTREGUE', 'ENTREGUE']);
  return 'ENTREGUE';
}

const ORDEM: OrderStatus[] = ['RECEBIDO', 'EM_PRODUCAO', 'PRONTO', 'ENTREGUE'];

async function main() {
  const url = process.env.DATABASE_URL ?? '';
  if (process.env.DEMO_SEED !== '1' || !url.includes('.neon.tech')) {
    throw new Error('Use DEMO_SEED=1 e uma DATABASE_URL do Neon.');
  }
  if (await prisma.customer.count({ where: { email: { endsWith: `@${DOMINIO}` } } })) {
    console.log('Dados de demonstração já existem: nada a fazer.');
    return;
  }

  const variantes = await prisma.productVariant.findMany({
    where: { active: true, product: { active: true } },
    include: { product: true, color: true },
    orderBy: [{ product: { position: 'asc' } }, { id: 'asc' }],
  });
  // Fora os preços de teste do cadastro, que distorceriam o faturamento.
  const vendaveis = variantes.filter(
    (v) => (v.price ?? v.product.basePrice).toNumber() < 500,
  );
  const bairros = await prisma.shippingNeighborhood.findMany({
    where: { active: true, zone: { active: true } },
    include: { zone: true },
    orderBy: [{ city: 'asc' }, { nameKey: 'asc' }],
  });
  if (!vendaveis.length || !bairros.length) {
    throw new Error('Catálogo ou frete vazio: copie-os antes.');
  }

  const clientes = [];
  for (const [i, name] of NOMES.entries()) {
    clientes.push(
      await prisma.customer.create({
        data: {
          name,
          email: emailDe(name),
          whatsapp: `558390000${String(i + 1).padStart(4, '0')}`,
          createdAt: new Date(Date.now() - (90 - i) * DIA),
        },
      }),
    );
  }

  // Do mais antigo para o mais novo, para o número do pedido crescer com a data.
  const idades = Array.from({ length: TOTAL_PEDIDOS }, (_, i) => idadeEmDias(i)).sort(
    (a, b) => b - a,
  );

  for (const idade of idades) {
    const criadoEm = new Date(
      Date.now() - idade * DIA - inteiro(1, idade === 0 ? 3 : 9) * HORA,
    );
    const entrega = acaso() < 0.6;
    const bairro = entrega ? um(bairros) : null;
    const pago = !(idade <= 20 && acaso() < 0.08);
    const status: OrderStatus = pago ? statusPara(idade) : 'RECEBIDO';

    const itens = Array.from({ length: acaso() < 0.25 ? 2 : 1 }, () => {
      const v = um(vendaveis);
      const unitPrice = v.price ?? v.product.basePrice;
      const quantity = acaso() < 0.1 ? inteiro(6, 15) : inteiro(1, 3);
      const notes = um(OBSERVACOES);
      return {
        variantId: v.id,
        productName: v.product.name,
        variantName: [v.color?.name, v.size].filter(Boolean).join(' / ') || null,
        unitPrice,
        quantity,
        totalPrice: unitPrice.mul(quantity),
        customization: {
          create: {
            mode: 'UPLOAD_SIMPLES' as const,
            text: um(TEXTOS),
            notes,
            createdAt: criadoEm,
          },
        },
      };
    });

    const subtotal = itens.reduce((s, i) => s.add(i.totalPrice), new Prisma.Decimal(0));
    const shippingFee = bairro ? bairro.zone.fee : new Prisma.Decimal(0);
    const total = subtotal.add(shippingFee);
    const method: PaymentMethod = acaso() < 0.7 ? 'PIX' : 'CREDITO';
    const paymentStatus: PaymentStatus = pago ? 'PAGO' : 'PENDENTE';
    const pagoEm = new Date(criadoEm.getTime() + inteiro(2, 30) * 60_000);

    // Histórico coerente: uma linha por etapa até o status atual, nunca no futuro.
    const etapas = ORDEM.slice(0, ORDEM.indexOf(status) + 1);
    const passo = (Date.now() - criadoEm.getTime()) / (etapas.length + 1);
    const historico = etapas.map((toStatus, n) => ({
      fromStatus: n ? etapas[n - 1] : null,
      toStatus,
      changedBy: n ? 'Layne' : null,
      createdAt: new Date(criadoEm.getTime() + n * Math.min(passo, 1.5 * DIA)),
    }));

    await prisma.order.create({
      data: {
        customerId: um(clientes).id,
        status,
        paymentStatus,
        subtotal,
        shippingFee,
        total,
        deliveryType: entrega ? 'ENTREGA' : 'RETIRADA',
        ...(bairro && {
          shippingZoneId: bairro.zoneId,
          addressStreet: 'Rua de Demonstração',
          addressNumber: String(inteiro(10, 900)),
          addressNeighborhood: bairro.name,
          addressCity: bairro.city,
          addressState: 'PB',
        }),
        createdAt: criadoEm,
        items: { create: itens },
        statusHistory: { create: historico },
        payments: {
          create: {
            method,
            status: paymentStatus,
            amount: total,
            paidAt: pago ? pagoEm : null,
            createdAt: criadoEm,
          },
        },
      },
    });
  }

  console.log(`Criados ${clientes.length} clientes e ${TOTAL_PEDIDOS} pedidos fictícios.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
