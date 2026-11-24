import { useId, useMemo, useState, type ChangeEvent, type ReactNode } from 'react'
import { Icone } from '../../../components/ui/Icone'
import type { CorProduto } from '../../../types/produto'
import { cx } from '../../../utils/texto'
import { CORES } from '../mock/produtos'
import {
  ESCALA_INICIAL,
  FONTES,
  LIMITE_TEXTO_ELEMENTO,
  MODOS,
  ROTULO_LADO,
  TAMANHO_MIN_FRACAO,
  descreverElemento,
  escalaCheia,
  recomendacaoVolta,
  type ElementoArte,
  type Faixa,
  type Lado,
} from '../personalizacao'
import type { Personalizacao } from '../usePersonalizacao'
import { ACEITA_IMAGEM, LADO_MIN_RECOMENDADO, TAMANHO_MAX_MB, TINTAS } from '../usePersonalizacaoRapida'
import { EditorArea } from './EditorArea'
import { SeletorCor } from './SeletorCor'
import styles from './PersonalizarProduto.module.css'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'

/* Tintas do texto: as da personalização rápida + amarelo, branco e preto (para produtos escuros). */
const CORES_TEXTO: CorProduto[] = [
  ...TINTAS,
  CORES.amarelo,
  CORES.branco,
  { id: 'preto-tinta', nome: 'Preto', hex: '#111111' },
]

/* Cores de acesso rápido do fundo. */
const CORES_FUNDO: CorProduto[] = [CORES.branco, CORES.preto, CORES.rosa, CORES.amarelo, CORES.azul, CORES.verde, CORES.roxo]

/** Cor com que o fundo começa ao escolher "Cor" (rosa bem claro da marca). */
const FUNDO_COR_INICIAL = '#FAD1DC'

interface PersonalizarProdutoProps {
  personalizacao: Personalizacao
  faixa: Faixa
  /** Lado que a prévia 3D está mostrando: é onde entram os elementos novos. */
  ladoVisivel: Lado
  corProduto: CorProduto
  /** Área de impressão do produto, ex.: "20 × 9 cm" (base da recomendação de imagem para 360°). */
  areaImpressao?: string
  /** Gira a prévia para mostrar um lado (ao escolher um elemento). */
  onMostrarLado: (lado: Lado) => void
  onAbrirTutorial: () => void
  /** Chave Fácil | Livre, renderizada logo abaixo do título. */
  seletor?: ReactNode
  className?: string
}

const formatar = (n: number) => n.toLocaleString('pt-BR')

export function PersonalizarProduto({
  personalizacao: p,
  faixa,
  ladoVisivel,
  corProduto,
  areaImpressao,
  onMostrarLado,
  onAbrirTutorial,
  seletor,
  className,
}: PersonalizarProdutoProps) {
  const id = useId()
  const sel = p.selecionado
  const [observacoesAbertas, setObservacoesAbertas] = useState(false)
  const recomendacao = useMemo(() => recomendacaoVolta(faixa, areaImpressao), [faixa, areaImpressao])

  function escolher(el: ElementoArte) {
    p.selecionar(el.id)
    onMostrarLado(el.lado)
  }

  function enviarImagem(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (arquivo) void p.adicionarImagem(arquivo, ladoVisivel)
  }

  // Do topo para o fundo da pilha, como numa lista de camadas.
  const naOrdemDaPilha = [...p.elementos].reverse()

  return (
    <section className={cx(styles.painel, className)} aria-labelledby={`${id}-titulo`}>
      <div className={styles.topo}>
        <h2 id={`${id}-titulo`} className={styles.titulo}>
          Personalize
        </h2>
        <button type="button" className={styles.link} onClick={onAbrirTutorial}>
          Ver tutorial
        </button>
      </div>

      {seletor}

      <div data-tour="modo-impressao">
      <fieldset className={styles.grupo}>
        <legend className={styles.rotulo}>Onde imprimir</legend>
        <div className={styles.segmentado}>
          {MODOS.map((modo) => (
            <label
              key={modo.id}
              className={cx(styles.segmento, modo.id === 'frente-verso' && styles.segmentoLargo)}
              title={modo.descricao}
            >
              <input
                type="radio"
                name={`${id}-modo`}
                value={modo.id}
                checked={p.modo === modo.id}
                onChange={() => {
                  p.definirModo(modo.id)
                  onMostrarLado(modo.id === 'verso' ? 'verso' : 'frente')
                }}
              />
              <span>{modo.rotulo}</span>
            </label>
          ))}
        </div>
        {p.modo === 'volta' && (
          <div className={styles.recomendacao} role="note">
            <Icone nome="area" tamanho={18} className={styles.recomendacaoIcone} />
            <div>
              <p className={styles.recomendacaoTitulo}>Imagem para a volta inteira</p>
              {recomendacao ? (
                <>
                  <p>
                    Ideal: <strong>{formatar(recomendacao.larguraPx)} × {formatar(recomendacao.alturaPx)} px</strong> (
                    {formatar(recomendacao.larguraCm)} × {formatar(recomendacao.alturaCm)} cm a 300 dpi), proporção{' '}
                    {recomendacao.proporcao}.
                  </p>
                  <p>
                    Mínimo: {formatar(recomendacao.minLarguraPx)} × {formatar(recomendacao.minAlturaPx)} px. Abaixo disso a
                    arte pode sair borrada.
                  </p>
                </>
              ) : (
                <p>Use uma imagem bem larga (proporção de cerca de 2:1) e com 2000 px ou mais de largura.</p>
              )}
              <p>PNG, JPG ou WebP até {TAMANHO_MAX_MB} MB. Deixe as margens livres para a alça.</p>
            </div>
          </div>
        )}
      </fieldset>
      </div>

      <div className={cx(styles.grupo, styles.grupoElementos)} data-tour="elementos">
        <p className={styles.rotulo} id={`${id}-elementos`}>
          Elementos · {p.elementos.length}
        </p>
        {p.elementos.length > 0 && (
          <ul className={styles.lista} aria-labelledby={`${id}-elementos`}>
            {naOrdemDaPilha.map((el, posicao) => {
              const fora = p.foraDaImpressao(el)
              return (
                <li key={el.id}>
                  <button
                    type="button"
                    className={cx(styles.item, sel?.id === el.id && styles.itemAtivo)}
                    onClick={() => escolher(el)}
                    aria-pressed={sel?.id === el.id}
                  >
                    <span className={cx(styles.itemIcone, el.tipo === 'imagem' && styles.itemIconeImagem)} aria-hidden="true">
                      {el.tipo === 'texto' ? (
                        'T'
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                          <rect x="2" y="3" width="12" height="10" rx="2" stroke="currentColor" strokeWidth="1.4" />
                          <path d="M3 12l3.5-4 3 3 2-2 2.5 3" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                    <span className={styles.itemNome}>{descreverElemento(el)}</span>
                    {posicao === 0 && naOrdemDaPilha.length > 1 && <span className={styles.itemTopo}>Topo</span>}
                    <span className={cx(styles.itemLado, fora && styles.itemFora)}>
                      {fora ? 'Fora' : ROTULO_LADO[el.lado]}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        <div className={styles.adicionar} data-tour="adicionar-elemento">
          <button type="button" className={styles.adicionarBotao} onClick={() => p.adicionarTexto(ladoVisivel)}>
            + Texto
          </button>
          <label className={cx(styles.adicionarBotao, p.carregando && styles.adicionarCarregando)}>
            <input type="file" accept={ACEITA_IMAGEM} className="sr-only" onChange={enviarImagem} disabled={p.carregando} />
            {p.carregando ? 'Abrindo…' : '+ Imagem'}
          </label>
        </div>
        {p.erroImagem && (
          <p role="alert" className={styles.erro}>{p.erroImagem}</p>
        )}
      </div>

      {sel && (
        <EditorElemento
          key={sel.id}
          p={p}
          el={sel}
          faixa={faixa}
          corProduto={corProduto}
          recomendacao={recomendacao}
          onMostrarLado={onMostrarLado}
        />
      )}

      <FundoEstampa p={p} />

      {observacoesAbertas || p.observacoes ? (
        <div className={styles.grupo}>
          <label htmlFor={`${id}-obs`} className={styles.rotulo}>
            Observações
          </label>
          <Textarea
            id={`${id}-obs`}
            rows={3}
            value={p.observacoes}
            onChange={(e) => p.definirObservacoes(e.target.value)}
            placeholder="Ex.: a foto é da festa de 80 anos, pode clarear um pouco?"
            autoFocus={observacoesAbertas && !p.observacoes}
          />
        </div>
      ) : (
        <button type="button" className={cx(styles.link, styles.linkInicio)} onClick={() => setObservacoesAbertas(true)}>
          + Observações para a Layne
        </button>
      )}
    </section>
  )
}

/* ---------- Fundo da estampa ---------- */

type TipoFundo = 'nenhum' | 'cor' | 'imagem'

const OPCOES_FUNDO: Array<{ id: TipoFundo; rotulo: string }> = [
  { id: 'nenhum', rotulo: 'Sem fundo' },
  { id: 'cor', rotulo: 'Cor' },
  { id: 'imagem', rotulo: 'Imagem' },
]

/** Fundo que cobre toda a área de impressão: sem fundo, cor lisa ou imagem. */
function FundoEstampa({ p }: { p: Personalizacao }) {
  const id = useId()
  // "Imagem" fica marcada enquanto a pessoa ainda não enviou o arquivo.
  const [esperandoImagem, setEsperandoImagem] = useState(false)
  const tipo: TipoFundo = p.fundo?.tipo ?? (esperandoImagem ? 'imagem' : 'nenhum')

  function escolher(novo: TipoFundo) {
    if (novo === tipo) return
    setEsperandoImagem(novo === 'imagem')
    if (novo === 'nenhum') p.removerFundo()
    if (novo === 'cor') p.definirFundoCor(FUNDO_COR_INICIAL)
    if (novo === 'imagem' && p.fundo?.tipo === 'cor') p.removerFundo()
  }

  function enviar(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (arquivo) void p.definirFundoImagem(arquivo)
  }

  return (
    <div data-tour="fundo-produto">
    <fieldset className={styles.grupo}>
      <legend className={styles.rotulo}>Fundo</legend>
      <div className={styles.segmentado}>
        {OPCOES_FUNDO.map((opcao) => (
          <label key={opcao.id} className={styles.segmento}>
            <input
              type="radio"
              name={`${id}-fundo`}
              checked={tipo === opcao.id}
              onChange={() => escolher(opcao.id)}
            />
            <span>{opcao.rotulo}</span>
          </label>
        ))}
      </div>

      {p.fundo?.tipo === 'cor' && (
        <SeletorCor
          rotulo="Cor do fundo"
          valor={p.fundo.cor}
          onChange={p.definirFundoCor}
          rapidas={CORES_FUNDO}
        />
      )}

      {tipo === 'imagem' && (
        <>
          {p.fundo?.tipo === 'imagem' ? (
            <div className={cx(styles.imagemInfo, p.fundo.imagem.baixaResolucao && styles.imagemBaixa)}>
              <img src={p.fundo.imagem.url} alt="" className={styles.imagemMiniatura} />
              <div>
                <p className={styles.imagemNome}>{p.fundo.imagem.nome}</p>
                <p className={styles.imagemDetalhe}>
                  {p.fundo.imagem.largura} × {p.fundo.imagem.altura} px
                  {p.fundo.imagem.baixaResolucao ? ' · pode sair borrada' : ' · boa qualidade'}
                </p>
              </div>
            </div>
          ) : null}
          <div className={styles.adicionar}>
            <label className={cx(styles.adicionarBotao, p.carregando && styles.adicionarCarregando)}>
              <input type="file" accept={ACEITA_IMAGEM} className="sr-only" onChange={enviar} disabled={p.carregando} />
              {p.carregando ? 'Abrindo…' : p.fundo?.tipo === 'imagem' ? 'Trocar imagem' : '+ Imagem de fundo'}
            </label>
            {p.fundo?.tipo === 'imagem' && (
              <button
                type="button"
                className={styles.adicionarBotao}
                onClick={() => {
                  p.removerFundo()
                  setEsperandoImagem(false)
                }}
              >
                Remover
              </button>
            )}
          </div>
        </>
      )}
      {p.erroFundo && (
        <p role="alert" className={styles.erro}>{p.erroFundo}</p>
      )}
      {tipo !== 'nenhum' && <p className={styles.apoio}>O fundo cobre toda a área de impressão, por trás dos textos e imagens.</p>}
    </fieldset>
    </div>
  )
}

/* ---------- Editor do elemento ---------- */

interface EditorElementoProps {
  p: Personalizacao
  el: ElementoArte
  faixa: Faixa
  corProduto: CorProduto
  recomendacao: ReturnType<typeof recomendacaoVolta>
  onMostrarLado: (lado: Lado) => void
}

/** Ajustes do elemento escolhido: conteúdo, fonte, cor, lado, posição, ordem, tamanho e rotação. */
function EditorElemento({ p, el, faixa, corProduto, recomendacao, onMostrarLado }: EditorElementoProps) {
  const id = useId()
  const fora = p.foraDaImpressao(el)

  // O tamanho é mostrado em % da área de impressão: 100% = preenche o campo.
  const cheia = escalaCheia(el, faixa)
  const tamanho = Math.max(TAMANHO_MIN_FRACAO * 100, Math.min(100, Math.round((el.escala / cheia) * 100)))
  const escalaPadrao = Math.min(ESCALA_INICIAL[el.tipo], cheia)
  const tamanhoPadrao = el.escala === escalaPadrao || Math.abs(el.escala - escalaPadrao) < 0.001

  const indice = p.elementos.findIndex((e) => e.id === el.id)
  const noTopo = indice === p.elementos.length - 1
  const noFundo = indice === 0

  const baixaVolta = el.tipo === 'imagem' && el.lado === 'volta' && recomendacao && el.imagem.largura < recomendacao.minLarguraPx
  const baixa = el.tipo === 'imagem' && (el.imagem.baixaResolucao || Boolean(baixaVolta))

  function trocarLado(lado: Lado) {
    p.atualizar(el.id, { lado })
    onMostrarLado(lado)
  }

  return (
    <div className={styles.editor} role="group" aria-label={`Editar ${descreverElemento(el)}`} data-tour="editor-elemento">
      <div className={styles.editorTopo}>
        <p className={styles.editorTitulo}>{el.tipo === 'texto' ? 'Texto' : 'Imagem'}</p>
        <div className={styles.editorAcoes}>
          <button type="button" className={cx(styles.link, styles.linkNeutro)} onClick={() => p.remover(el.id)}>
            Remover
          </button>
          <button type="button" className={styles.link} onClick={() => p.selecionar(null)}>
            Concluir
          </button>
        </div>
      </div>

      {fora && (
        <p role="status" className={styles.alerta}>
          <span>
            Este lado não está sendo impresso.{' '}
            {p.modo !== 'volta' && (
              <button type="button" className={styles.link} onClick={() => p.definirModo('frente-verso')}>
                Imprimir frente e verso
              </button>
            )}
          </span>
        </p>
      )}

      {el.tipo === 'texto' ? (
        <>
          <div className={styles.grupo}>
            <label htmlFor={`${id}-texto`} className={styles.rotulo}>
              Texto
            </label>
            <Input
              id={`${id}-texto`}
              value={el.texto}
              maxLength={LIMITE_TEXTO_ELEMENTO}
              onChange={(e) => p.atualizar(el.id, { texto: e.target.value })}
              placeholder="Digite o nome, frase ou data"
              autoComplete="off"
              autoFocus={el.texto === ''}
            />
          </div>
          <fieldset className={styles.grupo}>
            <legend className={styles.rotulo}>Fonte</legend>
            <div className={styles.fontes}>
              {FONTES.map((fonte) => (
                <label key={fonte.id} className={styles.fonte}>
                  <input
                    type="radio"
                    name={`${id}-fonte`}
                    checked={el.fonte === fonte.id}
                    onChange={() => p.atualizar(el.id, { fonte: fonte.id })}
                  />
                  <span style={{ fontFamily: fonte.familia, fontWeight: fonte.peso }}>{fonte.nome}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className={styles.grupo}>
            <p className={styles.rotulo}>Cor do texto</p>
            <SeletorCor
              rotulo="Cor do texto"
              valor={el.cor}
              onChange={(cor) => p.atualizar(el.id, { cor })}
              rapidas={CORES_TEXTO}
            />
          </div>
        </>
      ) : (
        <div className={cx(styles.imagemInfo, baixa && styles.imagemBaixa)}>
          <img src={el.imagem.url} alt="" className={styles.imagemMiniatura} />
          <div>
            <p className={styles.imagemNome}>{el.imagem.nome}</p>
            <p className={styles.imagemDetalhe}>
              {el.imagem.largura} × {el.imagem.altura} px
              {baixaVolta && recomendacao
                ? ` · para 360° o ideal é ${formatar(recomendacao.larguraPx)} px de largura`
                : baixa
                  ? ` · pode sair borrada (use ${LADO_MIN_RECOMENDADO} px ou mais)`
                  : ' · boa qualidade'}
            </p>
          </div>
        </div>
      )}

      {p.modo === 'frente-verso' && (
        <fieldset className={styles.grupo}>
          <legend className={styles.rotulo}>Lado</legend>
          <div className={styles.segmentado}>
            {(['frente', 'verso'] as const).map((lado) => (
              <label key={lado} className={styles.segmento}>
                <input type="radio" name={`${id}-lado`} checked={el.lado === lado} onChange={() => trocarLado(lado)} />
                <span>{ROTULO_LADO[lado]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className={styles.grupo} data-tour="posicao-area">
        <p className={styles.rotulo}>Posição · {ROTULO_LADO[el.lado]}</p>
        <EditorArea
          faixa={faixa}
          lado={el.lado}
          elementos={p.elementos.filter((e) => e.lado === el.lado)}
          selecionadoId={el.id}
          corFundo={corProduto.hex}
          fundo={p.fundo}
          onSelecionar={p.selecionar}
          onMover={(alvo, x, y) => p.atualizar(alvo, { x, y })}
        />
        <div className={styles.acoesPar} data-tour="centralizar">
          <button
            type="button"
            className={styles.acao}
            onClick={() => p.atualizar(el.id, { x: 0.5 })}
            disabled={el.x === 0.5}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M8 1.5v13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeDasharray="2 2" />
              <rect x="3" y="5" width="10" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            Centralizar horizontal
          </button>
          <button
            type="button"
            className={styles.acao}
            onClick={() => p.atualizar(el.id, { y: 0.5 })}
            disabled={el.y === 0.5}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M1.5 8h13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeDasharray="2 2" />
              <rect x="5" y="3" width="6" height="10" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            Centralizar vertical
          </button>
        </div>
      </div>

      <fieldset className={styles.grupo} data-tour="ordem-elemento">
        <legend className={styles.rotulo}>Ordem (quem fica por cima)</legend>
        <div className={styles.acoesPar}>
          <button type="button" className={styles.acao} onClick={() => p.ordenar(el.id, 'topo')} disabled={noTopo}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 3h10M8 14V6m-3 3 3-3 3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Trazer para frente
          </button>
          <button type="button" className={styles.acao} onClick={() => p.ordenar(el.id, 'subir')} disabled={noTopo}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M8 13V3m-4 4 4-4 4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Subir um nível
          </button>
          <button type="button" className={styles.acao} onClick={() => p.ordenar(el.id, 'fundo')} disabled={noFundo}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 13h10M8 2v8m-3-3 3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Enviar para trás
          </button>
          <button type="button" className={styles.acao} onClick={() => p.ordenar(el.id, 'descer')} disabled={noFundo}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M8 3v10m-4-4 4 4 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Descer um nível
          </button>
        </div>
      </fieldset>

      <div className={styles.faixas}>
        <div className={styles.faixa} data-tour="tamanho">
          <div className={styles.linhaRotulo}>
            <label htmlFor={`${id}-tamanho`} className={styles.rotulo}>
              Tamanho
            </label>
            <span className={styles.valorLinha}>
              <span className={styles.valor}>{tamanho}%</span>
              <button
                type="button"
                className={styles.redefinir}
                onClick={() => p.atualizar(el.id, { escala: escalaPadrao })}
                disabled={tamanhoPadrao}
                aria-label="Redefinir o tamanho"
              >
                Redefinir
              </button>
            </span>
          </div>
          <input
            id={`${id}-tamanho`}
            type="range"
            min={TAMANHO_MIN_FRACAO * 100}
            max={100}
            step={1}
            value={tamanho}
            onChange={(e) => p.atualizar(el.id, { escala: (Number(e.target.value) / 100) * cheia })}
            aria-valuetext={`${tamanho}% da área de impressão`}
          />
          <p className={styles.apoio}>100% preenche toda a área de impressão.</p>
        </div>
        <div className={styles.faixa} data-tour="rotacao">
          <div className={styles.linhaRotulo}>
            <label htmlFor={`${id}-rotacao`} className={styles.rotulo}>
              Rotação
            </label>
            <span className={styles.valorLinha}>
              <span className={styles.valor}>{el.rotacao}°</span>
              <button
                type="button"
                className={styles.redefinir}
                onClick={() => p.atualizar(el.id, { rotacao: 0 })}
                disabled={el.rotacao === 0}
                aria-label="Redefinir a rotação para 0 grau"
              >
                Redefinir
              </button>
            </span>
          </div>
          <input
            id={`${id}-rotacao`}
            type="range"
            min={-180}
            max={180}
            step={1}
            value={el.rotacao}
            onChange={(e) => p.atualizar(el.id, { rotacao: Number(e.target.value) })}
            aria-valuetext={`${el.rotacao} graus`}
          />
        </div>
      </div>
    </div>
  )
}
