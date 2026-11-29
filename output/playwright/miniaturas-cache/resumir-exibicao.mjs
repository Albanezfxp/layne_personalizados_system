// Junta os resultado-exibicao-*.json e compara antes x depois (px do arquivo por px do aparelho).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const linhas = [], erros = []
for (const f of readdirSync('.').filter((n) => /^resultado-exibicao-.*\.json$/.test(n))) {
  const r = JSON.parse(readFileSync(f))
  linhas.push(...r.exibicao)
  erros.push(...r.erros)
}
const saida = linhas
  .filter((d) => d.modo === 'depois')
  .map((d) => {
    const a = linhas.find((x) => x.modo === 'antes' && x.tela === d.tela && x.local === d.local && x.arte === d.arte)
    return { tela: d.tela, local: d.local, arte: d.arte.replace(/-(foto|cor-texto)$/, ''), antes: `${a.arquivo.join('x')} > ${a.pintado.join('x')} r=${a.pxPorPxDoAparelho}`, depois: `${d.arquivo.join('x')} > ${d.pintado.join('x')} r=${d.pxPorPxDoAparelho}`, ra: a.pxPorPxDoAparelho, rd: d.pxPorPxDoAparelho, mudouTamanho: Math.abs(a.pintado[0] - d.pintado[0]) > 1 || Math.abs(a.pintado[1] - d.pintado[1]) > 1 }
  })
writeFileSync('resumo-exibicao.json', JSON.stringify(saida, null, 1))
console.log('combinações', saida.length, 'erros', erros)
console.log('tamanho na tela mudou:', saida.filter((s) => s.mudouTamanho).length)
console.log('com menos de 1 px de arquivo por px do aparelho: antes', saida.filter((s) => s.ra < 0.99).length, 'depois', saida.filter((s) => s.rd < 0.99).length)
const piorou = saida.filter((s) => s.mudouTamanho || (s.rd < 0.99 && s.rd < s.ra - 0.02))
for (const s of piorou) console.log([s.tela, s.local, s.arte, s.antes, s.depois].join(' | '))
console.log('--- já abaixo de 1 antes e iguais depois')
for (const s of saida.filter((s) => s.rd < 0.99 && !piorou.includes(s))) console.log([s.tela, s.local, s.arte, s.depois].join(' | '))
console.log('--- menor razão por local (depois)')
for (const l of new Set(saida.map((s) => s.local))) console.log(l, Math.min(...saida.filter((s) => s.local === l).map((s) => s.rd)), 'maior área pintada', saida.filter((s) => s.local === l).map((s) => s.depois.split('> ')[1].split(' r=')[0]).sort((x, y) => Math.max(...y.split('x')) - Math.max(...x.split('x')))[0])
