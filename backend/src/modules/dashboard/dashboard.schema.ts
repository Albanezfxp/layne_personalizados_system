import { z } from 'zod';

export const periodoEnum = z.enum(['hoje', '7d', 'mes'], {
  error: 'Período inválido. Use hoje, 7d ou mes.',
});

export const visaoGeralQuerySchema = z.object({
  periodo: periodoEnum.default('mes'),
});

export const parteLoteEnum = z.enum(
  ['visao-geral', 'vendas-recentes', 'fila-producao', 'contadores-menu'],
  {
    error:
      'Parte inválida. Use visao-geral, vendas-recentes, fila-producao ou contadores-menu.',
  },
);

export const loteQuerySchema = z.object({
  /** Partes pedidas, separadas por vírgula. */
  incluir: z
    .string({ error: 'Informe em "incluir" o que buscar.' })
    .transform((texto) => texto.split(','))
    .pipe(z.array(parteLoteEnum)),
  /** Só vale para a parte `visao-geral`. */
  periodo: periodoEnum.default('mes'),
});

export type ParteLote = z.infer<typeof parteLoteEnum>;
export type LoteQuery = z.infer<typeof loteQuerySchema>;
export type Periodo = z.infer<typeof periodoEnum>;
export type VisaoGeralQuery = z.infer<typeof visaoGeralQuerySchema>;
