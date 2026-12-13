const formatoData = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'America/Sao_Paulo',
})

/** "agora há pouco", "há 5 min", "há 3 h" ou, depois de um dia, "em 26/11". */
export function tempoDesde(iso: string, agora = Date.now()): string {
  const data = new Date(iso)
  const minutos = Math.floor((agora - data.getTime()) / 60_000)
  if (minutos < 1) return 'agora há pouco'
  if (minutos < 60) return `há ${minutos} min`
  if (minutos < 24 * 60) return `há ${Math.floor(minutos / 60)} h`
  return `em ${formatoData.format(data)}`
}
