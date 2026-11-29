/** Instalado antes do app: recebe cada commit do React e anota quem renderizou, por quê e em quanto tempo. */
export function gancho() {
  let dados = { componentes: {}, commits: 0, totalMs: 0 }
  window.__medida = () => {
    const saida = dados
    dados = { componentes: {}, commits: 0, totalMs: 0 }
    return saida
  }
  const DE_FUNCAO = new Set([0, 11, 15])
  const anotar = (f, anterior) => {
    if (!DE_FUNCAO.has(f.tag)) return
    const nome = f.type?.displayName || f.type?.name || f.type?.render?.name
    if (!nome) return
    const c = (dados.componentes[nome] ??= { montagens: 0, atualizacoes: 0, ms: 0, motivos: {} })
    c.ms += f.actualDuration || 0
    if (!anterior) return void c.montagens++
    c.atualizacoes++
    let motivo = 'estado ou contexto'
    if (anterior.memoizedProps !== f.memoizedProps) {
      const a = anterior.memoizedProps || {}
      const b = f.memoizedProps || {}
      const mudou = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !Object.is(a[k], b[k]))
      motivo = mudou.length ? `props: ${mudou.sort().join(', ')}` : 'pai renderizou (props iguais)'
    }
    c.motivos[motivo] = (c.motivos[motivo] || 0) + 1
  }
  const andar = (f, anterior) => {
    if (!anterior) anotar(f, null)
    else {
      // Flag PerformedWork: o componente foi mesmo executado neste commit.
      if (f.flags & 1) anotar(f, anterior)
      if (f.child === anterior.child) return
    }
    for (let filho = f.child; filho; filho = filho.sibling) andar(filho, anterior ? filho.alternate : null)
  }
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject(r) {
      this.renderers.set(this.renderers.size + 1, r)
      return this.renderers.size
    },
    checkDCE() {},
    onScheduleFiberRoot() {},
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    onCommitFiberRoot(_id, raiz) {
      dados.commits++
      dados.totalMs += raiz.current.actualDuration || 0
      andar(raiz.current, raiz.current.alternate)
    },
  }
}
