import type { FaixaDatas, FiltroPeriodo, Periodo } from './tipos'

/** Chave estável do filtro: o cache e o lote do painel comparam por ela. */
export function chaveDoFiltro(filtro: FiltroPeriodo) {
  return typeof filtro === 'string' ? filtro : `${filtro.de}..${filtro.ate}`
}

/** Parâmetros da query de `GET /dashboard/lote`. */
export function paramsDoFiltro(filtro: FiltroPeriodo) {
  return typeof filtro === 'string'
    ? new URLSearchParams({ periodo: filtro })
    : new URLSearchParams({ de: filtro.de, ate: filtro.ate })
}

export function ehPeriodoFixo(filtro: FiltroPeriodo): filtro is Periodo {
  return typeof filtro === 'string'
}

const doisDigitos = (n: number) => String(n).padStart(2, '0')

/** Dia do calendário (hora local do aparelho) -> aaaa-mm-dd. */
export function dataParaIso(data: Date) {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`
}

/** aaaa-mm-dd -> meia-noite local desse dia. */
export function isoParaData(iso: string) {
  const [ano, mes, dia] = iso.split('-').map(Number)
  return new Date(ano, mes - 1, dia)
}

export function faixaDeDatas(de: Date, ate: Date | null): FaixaDatas {
  return { de: dataParaIso(de), ate: dataParaIso(ate ?? de) }
}

const fmtDiaMes = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
const fmtDiaMesAno = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })

const semPonto = (texto: string) => texto.replace(/\./g, '').replace(/ de /g, ' ')

/** "12 nov" ou "12 nov – 20 nov" (com o ano quando não é o atual). */
export function rotuloDaFaixa({ de, ate }: FaixaDatas, hoje: Date) {
  const inicio = isoParaData(de)
  const fim = isoParaData(ate)
  const mesmoAno = inicio.getFullYear() === hoje.getFullYear() && fim.getFullYear() === hoje.getFullYear()
  const fmt = mesmoAno ? fmtDiaMes : fmtDiaMesAno
  return de === ate
    ? semPonto(fmt.format(inicio))
    : `${semPonto(fmt.format(inicio))} – ${semPonto(fmt.format(fim))}`
}
