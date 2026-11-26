import { z } from 'zod';

export const periodoEnum = z.enum(['hoje', '7d', 'mes'], {
  error: 'Período inválido. Use hoje, 7d ou mes.',
});

export const visaoGeralQuerySchema = z.object({
  periodo: periodoEnum.default('mes'),
});

export type Periodo = z.infer<typeof periodoEnum>;
export type VisaoGeralQuery = z.infer<typeof visaoGeralQuerySchema>;
