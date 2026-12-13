import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { LockInput } from '@/components/ui/LockInput'
import { ErroApi } from '../../../lib/api'
import { salvarProduto, type DestaquePainel, type ProdutoPainel } from '../useProdutosPainel'
import { MenuEscolha } from './MenuEscolha'
import styles from './EdicaoProdutoPainel.module.css'

const MODO_IMPRESSAO: Record<string, string> = {
  VOLTA: 'volta inteira',
  FRENTE: 'frente',
  FRENTE_VERSO: 'frente e verso',
  PECA_INTEIRA: 'peça inteira',
}

const DESTAQUES: Array<['' | DestaquePainel, string]> = [
  ['', 'Nenhum'],
  ['MAIS_VENDIDO', 'Mais vendido'],
  ['NOVO', 'Novo'],
]

/** Máscara de moeda: só dígitos (centavos), no máximo R$ 999.999,99. "" quando vazio ou zero. */
const soCentavos = (texto: string) => texto.replace(/\D/g, '').slice(0, 8).replace(/^0+/, '')

/** "123456" → "1.234,56". */
function mascararPreco(centavos: string): string {
  if (!centavos) return ''
  const n = centavos.padStart(3, '0')
  const inteiro = n.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${inteiro},${n.slice(-2)}`
}

function lerEstoque(texto: string): number | null {
  return /^\d{1,6}$/.test(texto.trim()) ? Number(texto.trim()) : null
}

interface Props {
  produto: ProdutoPainel
  categorias: Array<{ slug: string; nome: string }>
  id: string
  onFechar: () => void
  onSalvo: (mensagem: string) => void
  /** O formulário saiu da tela com alterações que não foram salvas nem canceladas. */
  onNaoSalvo: (nomeDoProduto: string) => void
}

/**
 * Formulário que abre dentro da linha do produto, numa grade de 4 colunas com todos os campos
 * na mesma altura. A imagem é a silhueta SVG do catálogo, então aqui se edita só o que é dado:
 * nome, preço, capacidade, categoria, destaque, descrição e o estoque de cada cor.
 * SKU e área de impressão aparecem só para consulta.
 */
export function EdicaoProdutoPainel({ produto, categorias, id, onFechar, onSalvo, onNaoSalvo }: Props) {
  const idTitulo = useId()
  const [nome, setNome] = useState(produto.nome)
  const [preco, setPreco] = useState(soCentavos(String(produto.precoCentavos)))
  const [capacidade, setCapacidade] = useState(produto.capacidade ?? '')
  const [descricao, setDescricao] = useState(produto.descricao ?? '')
  const [categoria, setCategoria] = useState(produto.categoria?.slug ?? '')
  const [destaque, setDestaque] = useState<'' | DestaquePainel>(produto.destaque ?? '')
  const [sobDemanda, setSobDemanda] = useState(produto.sobDemanda)
  const [estoques, setEstoques] = useState(produto.variantes.map((v) => String(v.estoque)))
  const [tentou, setTentou] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erroApi, setErroApi] = useState<string | null>(null)

  const valores = JSON.stringify([nome, preco, capacidade, descricao, categoria, destaque, sobDemanda, estoques])
  const [iniciais] = useState(valores)
  const pendente = useRef(false)
  // Salvar e Cancelar são decisões da pessoa: nesses casos não há o que avisar.
  const decidido = useRef(false)
  pendente.current = !decidido.current && valores !== iniciais
  const avisar = useRef(onNaoSalvo)
  avisar.current = onNaoSalvo
  useEffect(
    () => () => {
      if (pendente.current && !decidido.current) avisar.current(produto.nome)
    },
    [],
  )

  const precoCentavos = preco ? Number(preco) : null
  const estoquesLidos = estoques.map(lerEstoque)
  const erros = {
    nome: nome.trim() ? undefined : 'Informe o nome.',
    preco: precoCentavos && precoCentavos > 0 ? undefined : 'Use um valor como 35,90.',
    categoria: categoria ? undefined : 'Escolha a categoria.',
    estoques: estoquesLidos.map((e) => (e === null ? 'Use um número inteiro.' : undefined)),
  }
  const valido = !erros.nome && !erros.preco && !erros.categoria && erros.estoques.every((e) => !e)
  const mostrarErro = (msg: string | undefined) => (tentou ? msg : undefined)

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    setTentou(true)
    setErroApi(null)
    if (!valido || precoCentavos === null) {
      // Leva o foco ao primeiro campo com erro, depois que os erros aparecem.
      requestAnimationFrame(() => formulario.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    setSalvando(true)
    try {
      await salvarProduto(produto, {
        nome: nome.trim(),
        precoCentavos,
        capacidade: capacidade.trim() || null,
        descricao: descricao.trim() || null,
        categoria,
        destaque: destaque || null,
        sobDemanda,
        estoques: estoquesLidos.map((e) => e ?? 0),
      })
      decidido.current = true
      onSalvo(produto.noBanco ? `"${nome.trim()}" foi atualizado.` : `"${nome.trim()}" foi salvo no banco.`)
    } catch (e) {
      setErroApi(e instanceof ErroApi ? e.message : 'Não deu para salvar. Confira a conexão e tente de novo.')
      setSalvando(false)
    }
  }

  const impressao = produto.impressao
    ? `${produto.impressao.larguraMm} × ${produto.impressao.alturaMm} mm · ${MODO_IMPRESSAO[produto.impressao.modo] ?? produto.impressao.modo}`
    : 'Sem área de impressão'

  return (
    <form id={id} className={styles.edicao} aria-labelledby={idTitulo} onSubmit={salvar} noValidate>
      <header className={styles.topo}>
        <h3 id={idTitulo} className={styles.titulo}>
          Editar produto
        </h3>
        {!produto.noBanco && (
          <p className={styles.aviso}>
            Ainda está só no catálogo do site. Ao salvar, é gravado no banco com a silhueta, as cores e a área de
            impressão do catálogo.
          </p>
        )}
      </header>

      <section className={styles.secao} aria-label="Dados do produto">
        <div className={styles.grade}>
          <LockInput
            label="Nome"
            obrigatorio
            // A linha acabou de abrir por um clique no lápis: o foco já vai para o primeiro campo.
            autoFocus
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            error={mostrarErro(erros.nome)}
            maxLength={200}
            classeCampo={styles.dupla}
          />
          <LockInput
            label="Preço"
            obrigatorio
            inputMode="decimal"
            leftIcon={<span className={styles.prefixo}>R$</span>}
            placeholder="0,00"
            value={mascararPreco(preco)}
            onChange={(e) => setPreco(soCentavos(e.target.value))}
            error={mostrarErro(erros.preco)}
          />
          <LockInput
            label="Capacidade ou medida"
            placeholder="Ex.: 325 ml"
            value={capacidade}
            onChange={(e) => setCapacidade(e.target.value)}
            maxLength={40}
          />

          <MenuEscolha
            rotulo="Categoria"
            campo={{ obrigatorio: true, erro: mostrarErro(erros.categoria) }}
            opcoes={categorias.map((c): [string, string] => [c.slug, c.nome])}
            atual={categoria}
            onEscolher={setCategoria}
          />
          <MenuEscolha rotulo="Destaque na loja" campo={{}} opcoes={DESTAQUES} atual={destaque} onEscolher={setDestaque} />
          <LockInput label="SKU" value={produto.sku ?? '—'} readOnly />
          <LockInput label="Área de impressão" value={impressao} readOnly title={impressao} />

          <LockInput
            label="Descrição"
            placeholder="Uma frase sobre o produto, como aparece na loja"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            maxLength={2000}
            classeCampo={styles.inteira}
          />
        </div>
      </section>

      <fieldset className={styles.secao}>
        <legend className={styles.legenda}>
          Estoque {produto.variantes.length > 1 ? 'por cor' : ''}
          {produto.rotuloOpcao ? ` e ${produto.rotuloOpcao.toLowerCase()}` : ''}
        </legend>
        <label className={styles.opcaoSobDemanda}>
          <input type="checkbox" checked={sobDemanda} onChange={(e) => setSobDemanda(e.target.checked)} />
          <span>
            Sob demanda (sem limite de estoque)
            <small>A Layne produz sob encomenda: a loja não limita a quantidade nem avisa que esgotou.</small>
          </span>
        </label>
        {sobDemanda ? null : produto.variantes.length === 0 ? (
          <p className={styles.semVariantes}>Este produto não tem cores cadastradas.</p>
        ) : (
          <div className={styles.grade}>
            {produto.variantes.map((v, i) => {
              const nomeVariante = [v.cor?.nome, v.opcao].filter(Boolean).join(' · ') || 'Padrão'
              return (
                <LockInput
                  key={v.id ?? i}
                  label={v.ativa ? nomeVariante : `${nomeVariante} (desativada)`}
                  inputMode="numeric"
                  leftIcon={
                    v.cor ? <span className={styles.amostra} style={{ background: v.cor.hex }} aria-hidden="true" /> : undefined
                  }
                  rightIcon={<span aria-hidden="true">un.</span>}
                  value={estoques[i]}
                  onChange={(e) => setEstoques((atual) => atual.map((x, j) => (j === i ? e.target.value : x)))}
                  error={mostrarErro(erros.estoques[i])}
                  classeCampo={v.ativa ? undefined : styles.inativa}
                />
              )
            })}
          </div>
        )}
      </fieldset>

      {erroApi && (
        <p className={styles.erroApi} role="alert">
          {erroApi}
        </p>
      )}

      <div className={styles.acoes}>
        <Button type="button" variante="fantasma" tamanho="compacto" onClick={() => {
            decidido.current = true
            onFechar()
          }}
          disabled={salvando}
        >
          Cancelar
        </Button>
        <Button type="submit" variante="secundario" tamanho="compacto" carregando={salvando}>
          {produto.noBanco ? 'Salvar alterações' : 'Salvar no banco'}
        </Button>
      </div>
    </form>
  )
}
