/** "Rosa Chiclete" → "rosa-chiclete" (sem acentos, só minúsculas, números e hífens). */
export function slugify(text: string, fallback = 'item'): string {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback
  );
}

/**
 * Primeiro slug livre a partir da base: "rosa", "rosa-2", "rosa-3"...
 * `ocupados` são os slugs que já existem (basta os que começam com a base).
 */
export function proximoSlugLivre(base: string, ocupados: Iterable<string>): string {
  const taken = new Set(ocupados);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}
