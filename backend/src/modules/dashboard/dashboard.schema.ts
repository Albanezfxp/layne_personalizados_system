import { z } from 'zod';

export const periodoEnum = z.enum(['hoje', '7d', 'mes'], {
  error: 'Período inválido. Use hoje, 7d ou mes.',
});

/** Maior período livre aceito, em dias (limita a consulta e o gráfico). */
export const MAX_DIAS_FAIXA = 366;

const dataSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a data no formato aaaa-mm-dd.')
  .refine((texto) => {
    const [a, m, d] = texto.split('-').map(Number);
    const data = new Date(Date.UTC(a, m - 1, d));
    return data.getUTCMonth() === m - 1 && data.getUTCDate() === d;
  }, 'Data inexistente.');

/** `de` e `ate` (inclusive) escolhem um dia ou período livre e valem mais que `periodo`. */
const faixaCampos = {
  de: dataSchema.optional(),
  ate: dataSchema.optional(),
};

function validarFaixa(
  q: { de?: string; ate?: string },
  ctx: z.RefinementCtx,
) {
  if (q.de === undefined && q.ate === undefined) return;
  if (q.de === undefined || q.ate === undefined) {
    ctx.addIssue({ code: 'custom', message: 'Informe "de" e "ate" juntos.' });
    return;
  }
  if (q.de > q.ate) {
    ctx.addIssue({ code: 'custom', message: '"de" não pode ser depois de "ate".' });
    return;
  }
  const dias = (Date.parse(q.ate) - Date.parse(q.de)) / 86_400_000 + 1;
  if (dias > MAX_DIAS_FAIXA) {
    ctx.addIssue({
      code: 'custom',
      message: `O período pode ter no máximo ${MAX_DIAS_FAIXA} dias.`,
    });
  }
}

export const visaoGeralQuerySchema = z
  .object({
    periodo: periodoEnum.default('mes'),
    ...faixaCampos,
  })
  .superRefine(validarFaixa);

export const parteLoteEnum = z.enum(
  ['visao-geral', 'vendas-recentes', 'fila-producao', 'contadores-menu'],
  {
    error:
      'Parte inválida. Use visao-geral, vendas-recentes, fila-producao ou contadores-menu.',
  },
);

export const loteQuerySchema = z
  .object({
    /** Partes pedidas, separadas por vírgula. */
    incluir: z
      .string({ error: 'Informe em "incluir" o que buscar.' })
      .transform((texto) => texto.split(','))
      .pipe(z.array(parteLoteEnum)),
    /** Só vale para a parte `visao-geral`. */
    periodo: periodoEnum.default('mes'),
    ...faixaCampos,
  })
  .superRefine(validarFaixa);

export type ParteLote = z.infer<typeof parteLoteEnum>;
export type LoteQuery = z.infer<typeof loteQuerySchema>;
export type Periodo = z.infer<typeof periodoEnum>;
/** Dia ou período livre (aaaa-mm-dd, `ate` inclusive); quando existe, vale no lugar do `Periodo`. */
export interface Faixa {
  de: string;
  ate: string;
}
export type VisaoGeralQuery = z.infer<typeof visaoGeralQuerySchema>;
