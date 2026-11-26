import { formatarPreco } from '../../utils/formatarPreco'

const DIA_MES = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
const HORA = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Decimal vindo da API como string ("1976.00") vira "R$ 1.976,00". */
export const reais = (valor: string | number) => formatarPreco(Math.round(Number(valor) * 100))

/** "24 nov, 14:30" */
export function dataHora(iso: string) {
  const d = new Date(iso)
  return `${DIA_MES.format(d).replace('.', '')}, ${HORA.format(d)}`
}

/** "há 3 h", "há 2 dias"; passada uma semana, mostra o dia. */
export function haQuanto(iso: string) {
  const d = new Date(iso)
  const min = Math.floor((Date.now() - d.getTime()) / 60000)
  if (min < 60) return `há ${Math.max(min, 1)} min`
  const horas = Math.floor(min / 60)
  if (horas < 24) return `há ${horas} h`
  const dias = Math.floor(horas / 24)
  if (dias < 7) return `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`
  return DIA_MES.format(d).replace('.', '')
}

export function tamanhoArquivo(bytes: number) {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}
