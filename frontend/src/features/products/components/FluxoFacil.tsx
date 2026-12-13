import { useId, useRef, useState, type ChangeEvent, type CSSProperties, type ReactNode, type Ref } from 'react'
import { Icone } from '../../../components/ui/Icone'
import type { CorProduto } from '../../../types/produto'
import { cx } from '../../../utils/texto'
import { ESTILOS, corLetrasDe, preenchido, type Espaco, type EstiloId } from '../estilosFaceis'
import { MODOS, ROTULO_LADO, recomendacaoVolta } from '../personalizacao'
import { ACEITA_IMAGEM, TAMANHO_MAX_MB } from '../usePersonalizacaoRapida'
import { PASSOS_FACIL, type FluxoFacil as Fluxo } from '../useFluxoFacil'
import { CORES } from '../mock/produtos'
import { SeletorCor } from './SeletorCor'
import { Swatches } from './Swatches'
import styles from './FluxoFacil.module.css'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'

/* Cores rápidas das letras: neutros e a marca (as demais ficam em "Mais cores"). */
const CORES_LETRAS: CorProduto[] = [
  { id: 'grafite', nome: 'Grafite', hex: '#262626' },
  { id: 'branco', nome: 'Branco', hex: '#FFFFFF' },
  CORES.rosa,
  { id: 'amarelo', nome: 'Amarelo', hex: '#FCD00F' },
  CORES.azul,
]

const ROTULO_ESPACO: Record<Espaco, string> = { foto: 'Foto', nome: 'Nome', frase: 'Frase' }

interface FluxoFacilProps {
  fluxo: Fluxo
  cores: CorProduto[]
  cor: CorProduto
  onCor: (cor: CorProduto) => void
  /** Gira a prévia para o lado que a pessoa vai preencher (ou para o meio da arte 360°). */
  onMostrarLado: (lado: 'frente' | 'verso' | 'volta') => void
  /** Quantidade e Adicionar do último passo; `antes` é o botão que divide a linha com o Adicionar. */
  compra: (antes: ReactNode) => ReactNode
  /** Oferece "Só a caneca (sem personalização)" junto dos estilos. */
  permiteSemArte?: boolean
  className?: string
}

/** Personalização da página do produto (proposta S4): estilo → preencher os espaços → cores. */
export function FluxoFacil({ fluxo: f, cores, cor, onCor, onMostrarLado, compra, permiteSemArte, className }: FluxoFacilProps) {
  const id = useId()
  const titulo = useRef<HTMLHeadingElement>(null)
  const { passo, estilo, conteudo } = f
  const [observacoesAbertas, setObservacoesAbertas] = useState(false)
  const semArte = Boolean(permiteSemArte) && f.semArte
  // Sem arte não há o que preencher: o primeiro passo já termina na compra.
  const ultimo = semArte || passo === PASSOS_FACIL.length - 1

  function irPara(novo: 0 | 1 | 2) {
    f.irPara(novo)
    // Leva o foco ao título do passo novo (leitor de tela anuncia e o teclado continua no lugar certo).
    requestAnimationFrame(() => titulo.current?.focus())
  }

  const voltar = passo > 0 && (
    <button type="button" className={styles.voltar} onClick={() => irPara((passo - 1) as 0 | 1)}>
      Voltar
    </button>
  )

  return (
    <section className={cx(styles.painel, className)} aria-labelledby={`${id}-titulo`}>
      <div className={styles.topo}>
        <h2 id={`${id}-titulo`} className={styles.titulo}>
          Personalize
        </h2>
        {!semArte && (
          <span className={styles.contagem}>
            Passo {passo + 1} de {PASSOS_FACIL.length}
          </span>
        )}
      </div>

      {!semArte && (
      <ol className={styles.etapas} aria-label="Etapas">
        {PASSOS_FACIL.map((nome, i) => {
          const estado = i < passo ? 'feito' : i === passo ? 'atual' : 'depois'
          const conteudo = (
            <>
              <span className={styles.etapaNumero} aria-hidden="true">
                {estado === 'feito' ? (
                  <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                    <path d="M2.5 6.2l2.2 2.2 4.8-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  i + 1
                )}
              </span>
              {nome}
            </>
          )
          return (
            <li key={nome} className={styles.etapa} data-estado={estado} aria-current={estado === 'atual' ? 'step' : undefined}>
              {estado === 'feito' ? (
                <button type="button" className={styles.etapaBotao} onClick={() => irPara(i as 0 | 1 | 2)}>
                  {conteudo}
                  <span className="sr-only"> (voltar para esta etapa)</span>
                </button>
              ) : (
                <span className={styles.etapaBotao}>{conteudo}</span>
              )}
            </li>
          )
        })}
      </ol>
      )}

      <div className={styles.passo}>
        {passo === 0 && (
          <>
            <Cabecalho
              ref={titulo}
              titulo={permiteSemArte ? 'Como você quer a caneca?' : 'Como você quer a arte?'}
              apoio={
                semArte
                  ? `Vai sem arte nem texto. ${cores.length > 1 ? 'Escolha a cor acima e a quantidade.' : 'Escolha a quantidade.'}`
                  : permiteSemArte
                    ? 'Escolha um estilo para personalizar ou leve só a caneca.'
                    : 'Escolha um estilo. Depois é só preencher.'
              }
            />
            {f.modos.length > 1 && !semArte && (
              <fieldset className={styles.grupo}>
                <legend className={styles.rotulo}>Onde imprimir</legend>
                <div className={styles.segmentado}>
                  {MODOS.filter((m) => f.modos.includes(m.id)).map((m) => (
                    <label key={m.id} className={styles.segmento}>
                      <input
                        type="radio"
                        name={`${id}-modo`}
                        checked={f.modo === m.id}
                        onChange={() => {
                          f.definirModo(m.id)
                          onMostrarLado(m.id === 'volta' ? 'volta' : 'frente')
                        }}
                      />
                      <span>{m.rotulo}</span>
                    </label>
                  ))}
                </div>
                <p className={styles.apoio}>{MODOS.find((m) => m.id === f.modo)?.descricao}</p>
              </fieldset>
            )}
            <fieldset className={styles.estilos}>
              <legend className="sr-only">{permiteSemArte ? 'Estilo da arte ou só a caneca' : 'Estilo da arte'}</legend>
              {ESTILOS.map((e) => (
                <label key={e.id} className={styles.estilo}>
                  <input
                    type="radio"
                    name={`${id}-estilo`}
                    className={styles.estiloInput}
                    value={e.id}
                    checked={!semArte && estilo.id === e.id}
                    onChange={() => f.escolherEstilo(e.id)}
                  />
                  <span className={cx(styles.estiloMiniatura, 'papel-reticulado')} aria-hidden="true">
                    <Miniatura estilo={e.id} foto={conteudo.foto?.url} />
                  </span>
                  <span className={styles.estiloNome}>{e.nome}</span>
                  <span className={styles.estiloApoio}>{e.apoio}</span>
                </label>
              ))}
              {permiteSemArte && (
                <label className={cx(styles.estilo, styles.liso)}>
                  <input
                    type="radio"
                    name={`${id}-estilo`}
                    className={styles.estiloInput}
                    value="sem-arte"
                    checked={semArte}
                    onChange={f.escolherSemArte}
                  />
                  <span className={cx(styles.estiloMiniatura, styles.lisoMiniatura, 'papel-reticulado')} aria-hidden="true">
                    <span className={styles.canecaLisa} />
                  </span>
                  <span className={styles.lisoTexto}>
                    <span className={styles.estiloNome}>Só a caneca</span>
                    <span className={styles.estiloApoio}>Sem personalização, mesmo preço</span>
                  </span>
                </label>
              )}
            </fieldset>
          </>
        )}

        {passo === 1 && (
          <>
            <Cabecalho ref={titulo} titulo="Preencha os espaços" apoio="A prévia muda na hora. Deixe em branco o que não quiser." />
            {f.modo === 'frente-verso' && (
              <fieldset className={styles.grupo}>
                <legend className="sr-only">Lado que você está preenchendo</legend>
                <div className={styles.segmentado}>
                  {(['frente', 'verso'] as const).map((lado) => (
                    <label key={lado} className={styles.segmento}>
                      <input
                        type="radio"
                        name={`${id}-lado`}
                        checked={f.lado === lado}
                        onChange={() => {
                          f.definirLado(lado)
                          onMostrarLado(lado)
                        }}
                      />
                      <span>
                        {ROTULO_LADO[lado]}
                        {f.ladoPreenchido(lado) && (
                          <>
                            <span aria-hidden="true"> ✓</span>
                            <span className="sr-only"> (preenchido)</span>
                          </>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {f.modo === 'volta' && f.faixa && estilo.espacos.includes('foto') && <AvisoVolta faixa={f.faixa} />}
            <ol className={styles.espacos} key={f.lado}>
              {estilo.espacos.map((espaco, i) => (
                <li key={espaco} className={styles.espaco}>
                  <span className={styles.espacoNumero} data-cheio={preenchido(conteudo, espaco) || undefined} aria-hidden="true">
                    {i + 1}
                  </span>
                  {espaco === 'foto' ? (
                    <EspacoFoto f={f} idBase={id} />
                  ) : (
                    <div className={styles.espacoCampo}>
                      <label htmlFor={`${id}-${espaco}`} className={styles.espacoRotulo}>
                        {ROTULO_ESPACO[espaco]}
                        {espaco === 'frase' && <span className={styles.opcional}> · opcional</span>}
                      </label>
                      <Input
                        id={`${id}-${espaco}`}
                        type="text"
                        autoComplete="off"
                        enterKeyHint="next"
                        maxLength={f.limites[espaco]}
                        placeholder={espaco === 'nome' ? 'Ex.: Ana Clara' : 'Ex.: desde 2019'}
                        value={conteudo[espaco]}
                        onChange={(e) => (espaco === 'nome' ? f.definirNome(e.target.value) : f.definirFrase(e.target.value))}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}

        {passo === 2 && (
          <>
            <Cabecalho ref={titulo} titulo="Escolha as cores" apoio="Confira na prévia e, se gostar, é só adicionar." />
            <div className={styles.grupo}>
              <p className={styles.rotulo}>Cor do produto · {cor.nome}</p>
              <Swatches
                cores={cores}
                rotulo={`Cor do produto, ${cor.nome}`}
                selecionada={cor.id}
                onSelecionar={onCor}
              />
            </div>
            {estilo.espacos.some((e) => e !== 'foto') && (
              <div className={styles.grupo}>
                <p className={styles.rotulo}>Cor das letras</p>
                <SeletorCor rotulo="Cor das letras" valor={corLetrasDe(estilo.id, conteudo, f.letras)} onChange={f.definirCorLetras} rapidas={CORES_LETRAS} />
              </div>
            )}
            {observacoesAbertas || f.observacoes ? (
              <div className={styles.grupo}>
                <label htmlFor={`${id}-obs`} className={styles.rotulo}>
                  Observações
                </label>
                <Textarea
                  id={`${id}-obs`}
                  rows={3}
                  value={f.observacoes}
                  onChange={(e) => f.definirObservacoes(e.target.value)}
                  placeholder="Ex.: a foto é da festa de 80 anos, pode clarear um pouco?"
                  autoFocus={observacoesAbertas && !f.observacoes}
                />
              </div>
            ) : (
              <button type="button" className={styles.link} onClick={() => setObservacoesAbertas(true)}>
                + Observações para a Layne
              </button>
            )}
            <div className={styles.pronto}>
              <p>
                <strong>Tudo pronto!</strong> Escolha a quantidade e toque em <strong>Adicionar</strong>.
              </p>
            </div>
          </>
        )}
      </div>

      {ultimo ? (
        compra(voltar)
      ) : (
        <div className={styles.navegacao}>
          {voltar}
          <button
            type="button"
            className={styles.continuar}
            onClick={() => irPara((passo + 1) as 1 | 2)}
            disabled={passo === 1 && !f.algumPreenchido}
            aria-describedby={passo === 1 && !f.algumPreenchido ? `${id}-dica` : undefined}
          >
            Continuar
          </button>
        </div>
      )}
      {passo === 1 && !f.algumPreenchido && (
        <p id={`${id}-dica`} className={styles.dica}>
          Preencha pelo menos um espaço para continuar.
        </p>
      )}
    </section>
  )
}

function Cabecalho({ ref, titulo, apoio }: { ref: Ref<HTMLHeadingElement>; titulo: string; apoio: string }) {
  return (
    <div className={styles.cabecalho}>
      <h3 ref={ref} tabIndex={-1} className={styles.pergunta}>
        {titulo}
      </h3>
      <p className={styles.apoio}>{apoio}</p>
    </div>
  )
}

function EspacoFoto({ f, idBase }: { f: Fluxo; idBase: string }) {
  const foto = f.conteudo.foto

  function enviar(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (arquivo) void f.enviarFoto(arquivo)
  }

  const entrada = (
    <input id={`${idBase}-foto`} type="file" accept={ACEITA_IMAGEM} className={styles.arquivo} onChange={enviar} />
  )

  return (
    <div className={styles.espacoCampo}>
      <span className={styles.espacoRotulo} id={`${idBase}-foto-rotulo`}>
        Foto
      </span>
      {foto ? (
        <div className={styles.fotoEnviada}>
          <img src={foto.url} alt="" className={styles.fotoMiniatura} />
          <div className={styles.fotoInfo}>
            <span className={styles.fotoNome}>{foto.nome}</span>
            {f.fotoBorrada ? (
              <span className={styles.fotoAlerta}>Foto pequena: pode sair borrada</span>
            ) : (
              <span className={styles.fotoOk}>Ótima para imprimir</span>
            )}
          </div>
          <label className={styles.fotoAcao}>
            {entrada}
            Trocar
          </label>
          <button type="button" className={styles.fotoRemover} onClick={f.removerFoto} aria-label={`Remover ${foto.nome}`}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : (
        <label className={styles.enviar} aria-describedby={`${idBase}-foto-rotulo`}>
          {entrada}
          <Icone nome="mais" tamanho={22} className={styles.enviarMais} />
          {f.carregando ? 'Abrindo a foto…' : 'Escolher do celular'}
        </label>
      )}
      {f.erroFoto && (
        <p role="alert" className={styles.erro}>{f.erroFoto}</p>
      )}
    </div>
  )
}

/** Tamanho de foto que preenche a volta inteira sem cortar nem borrar. */
function AvisoVolta({ faixa }: { faixa: NonNullable<Fluxo['faixa']> }) {
  const r = recomendacaoVolta(faixa)
  const n = (v: number) => v.toLocaleString('pt-BR')
  return (
    <p className={styles.aviso} role="note">
      A foto dá a volta inteira: prefira uma deitada. Ideal {n(r.larguraPx)} × {n(r.alturaPx)} px (mínimo {n(r.minLarguraPx)} ×{' '}
      {n(r.minAlturaPx)} px), PNG ou JPG até {TAMANHO_MAX_MB} MB.
    </p>
  )
}

/** Desenho do layout no card do estilo (a foto da pessoa entra no lugar da retícula quando existe). */
function Miniatura({ estilo, foto }: { estilo: EstiloId; foto?: string }) {
  const imagem: CSSProperties | undefined = foto ? { backgroundImage: `url("${foto}")` } : undefined
  const espacoFoto = cx(styles.foto, !foto && styles.fotoVazia)
  switch (estilo) {
    case 'nome':
      return (
        <span className={styles.face}>
          <span className={styles.barraNome} />
          <span className={styles.barraFrase} />
        </span>
      )
    case 'foto':
      return (
        <span className={styles.face}>
          <span className={cx(espacoFoto, styles.fotoGrande)} style={imagem} />
        </span>
      )
    case 'foto-nome':
      return (
        <span className={cx(styles.face, styles.faceEmpilhada)}>
          <span className={cx(espacoFoto, styles.fotoMedia)} style={imagem} />
          <span className={styles.barraNome} />
          <span className={styles.barraFrase} />
        </span>
      )
    case 'foto-fundo':
      return (
        <span className={cx(styles.face, styles.faceFundo, espacoFoto)} style={imagem}>
          <span className={cx(styles.barraNome, styles.barraClara)} />
          <span className={cx(styles.barraFrase, styles.barraClaraApoio)} />
        </span>
      )
  }
}
