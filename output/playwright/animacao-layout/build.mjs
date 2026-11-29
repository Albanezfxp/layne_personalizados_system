// Gera "antes" (fonte atual sem a opacidade em initial, só em memória) e "depois" do mesmo instante.
import { pathToFileURL } from 'node:url'
const { build } = await import(pathToFileURL(process.cwd() + '/node_modules/vite/dist/node/index.js'))
const dir = process.argv[2]
for (const versao of ['antes', 'depois']) {
  let trocou = false
  await build({
    logLevel: 'error',
    build: { outDir: `${dir}/${versao}`, emptyOutDir: true, minify: false },
    plugins: versao === 'antes' ? [{ name: 'antes', enforce: 'pre', transform(codigo, id) {
      if (!id.endsWith('DonutChart.tsx')) return
      const novo = codigo.replace(', opacity: f.visivel ? 1 : 0 }', ' }')
      trocou = novo !== codigo
      return novo
    } }] : [],
  })
  if (versao === 'antes' && !trocou) throw new Error('não removeu a opacidade em "antes"')
  console.log(versao, 'ok')
}
