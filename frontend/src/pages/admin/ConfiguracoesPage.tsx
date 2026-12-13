import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useBlocker } from 'react-router-dom'
import { AvisoFlutuante } from '../../components/ui/AvisoFlutuante'
import { Button } from '../../components/ui/Button'
import { CarregandoGota } from '../../components/ui/CarregandoGota'
import { Input } from '../../components/ui/Input'
import { CabecalhoAdmin } from '../../features/admin/components/CabecalhoAdmin'
import {
  alteracoesDe,
  formularioDe,
  houveMudanca,
  mascararTelefone,
  SECAO_DO_CAMPO,
  validar,
  type ErrosFormulario,
  type FormularioConfiguracoes,
  type SecaoConfiguracoes,
} from '../../features/admin/configuracoesFormulario'
import { useConfiguracoesPainel } from '../../features/admin/useConfiguracoesPainel'
import { useAuth } from '../../features/auth/useAuth'
import { FORMATOS_ARTE, ROTULO_FORMATO, TAMANHO_ARTE_TETO_MB, type Configuracoes } from '../../features/configuracoes/tipos'
import { ErroApi } from '../../lib/api'
import { formatarTelefoneBr, WHATSAPP_SUPORTE } from '../../lib/whatsapp'
import type { Aviso } from '../../features/products/useCarrinhoDemo'
import styles from './ConfiguracoesPage.module.css'

export default function ConfiguracoesPage() {
  const { dados, buscando, erro, recarregar, salvar } = useConfiguracoesPainel()

  return (
    <>
      <title>Configurações · Painel Layne</title>
      <CabecalhoAdmin titulo="Configurações" subtitulo="Dados da loja, regras dos pedidos e das artes, e o acesso ao painel." semBusca />
      {dados ? (
        <Formulario base={dados} salvar={salvar} />
      ) : erro ? (
        <section className={styles.estado} role="alert">
          <p>Não conseguimos carregar as configurações.</p>
          <Button variante="contorno" tamanho="compacto" onClick={recarregar}>
            Tentar de novo
          </Button>
        </section>
      ) : (
        <section className={styles.estado} aria-busy={buscando}>
          <CarregandoGota texto="Carregando as configurações" local="bloco" />
        </section>
      )}
    </>
  )
}

/* ---------------------------------------------------------------------------------------------- */

function Formulario({ base, salvar }: { base: Configuracoes; salvar: (a: ReturnType<typeof alteracoesDe>) => Promise<Configuracoes> }) {
  const [salvo, setSalvo] = useState(() => formularioDe(base))
  const [form, setForm] = useState(salvo)
  const [erros, setErros] = useState<ErrosFormulario>({})
  const [abertas, setAbertas] = useState<Record<SecaoConfiguracoes, boolean>>({ loja: false, pedidos: false, upload: false, conta: false })
  const [salvando, setSalvando] = useState(false)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const contadorAviso = useRef(0)
  const { usuario } = useAuth()

  const sujo = useMemo(() => houveMudanca(form, salvo), [form, salvo])

  // Fechar a aba ou recarregar com alteração solta pede confirmação ao navegador.
  useEffect(() => {
    if (!sujo) return
    const avisarSaida = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisarSaida)
    return () => window.removeEventListener('beforeunload', avisarSaida)
  }, [sujo])

  useEffect(() => {
    if (!aviso) return
    const fim = window.setTimeout(() => setAviso(null), aviso.tom === 'danger' ? 7000 : 3500)
    return () => window.clearTimeout(fim)
  }, [aviso])

  function mostrar(texto: string, tom: Aviso['tom'] = 'success') {
    contadorAviso.current += 1
    setAviso({ id: contadorAviso.current, texto, tom })
  }

  function mudar<K extends keyof FormularioConfiguracoes>(campo: K, valor: FormularioConfiguracoes[K]) {
    setForm((f) => ({ ...f, [campo]: valor }))
    // O erro some ao corrigir; ele volta, se ainda valer, na próxima tentativa de salvar.
    setErros((e) => {
      if (!e[campo]) return e
      const { [campo]: _tirado, ...resto } = e
      return resto
    })
  }

  function alternarSecao(secao: SecaoConfiguracoes) {
    setAbertas((a) => ({ ...a, [secao]: !a[secao] }))
  }

  function descartar() {
    setForm(salvo)
    setErros({})
  }

  async function enviar(): Promise<boolean> {
    const encontrados = validar(form)
    setErros(encontrados)
    const comErro = Object.keys(encontrados) as (keyof FormularioConfiguracoes)[]
    if (comErro.length > 0) {
      setAbertas((a) => ({ ...a, ...Object.fromEntries(comErro.map((c) => [SECAO_DO_CAMPO[c], true])) }))
      mostrar('Confira os campos marcados antes de salvar.', 'warning')
      return false
    }
    setSalvando(true)
    try {
      const resposta = await salvar(alteracoesDe(form, salvo))
      const novo = formularioDe(resposta)
      setSalvo(novo)
      setForm(novo)
      mostrar('Configurações salvas.')
      return true
    } catch (e) {
      mostrar(e instanceof ErroApi ? e.message : 'Não foi possível salvar. Confira a conexão e tente de novo.', 'danger')
      return false
    } finally {
      setSalvando(false)
    }
  }

  // Trocar de tela pelo menu salva sozinho. Se não der (campo inválido ou falha), fica na tela
  // com o motivo à vista. Ir para o login (sair ou sessão vencida) não é bloqueado.
  const saida = useBlocker(
    ({ currentLocation, nextLocation }) =>
      sujo && nextLocation.pathname !== currentLocation.pathname && nextLocation.pathname !== '/admin/login',
  )
  useEffect(() => {
    if (saida.state !== 'blocked') return
    void enviar().then((salvou) => (salvou ? saida.proceed() : saida.reset()))
    // Só o bloqueio dispara o salvamento; `enviar` muda a cada render.
  }, [saida.state])

  const emailDeAcesso = usuario?.email ?? ''
  const entregas = [form.allowPickup && 'retirada', form.allowDelivery && 'entrega'].filter(Boolean).join(' e ')

  return (
    <>
      <div className={styles.barra}>
        <p className={styles.estadoSalvo} role="status">
          {sujo ? (
            <>
              <span className={styles.ponto} aria-hidden="true" />
              Alterações não salvas
            </>
          ) : (
            'Tudo salvo'
          )}
        </p>
        <div className={styles.acoesBarra}>
          {sujo && (
            <Button variante="contorno" tamanho="compacto" onClick={descartar} disabled={salvando}>
              Descartar
            </Button>
          )}
          <Button tamanho="compacto" onClick={enviar} carregando={salvando} disabled={!sujo}>
            Salvar alterações
          </Button>
        </div>
      </div>

      <div className={styles.layout}>
        <div className={styles.secoes}>
          <Secao
            id="loja"
            titulo="Dados da loja"
            resumo="Nome, contato e rodapé"
            aberta={abertas.loja}
            alternar={() => alternarSecao('loja')}
            temErro={temErroNa('loja', erros)}
          >
            <div className={styles.grade}>
              <Input className={styles.campoPainel} rotulo="Nome da loja" obrigatorio value={form.storeName} erro={erros.storeName} maxLength={80} onChange={(e) => mudar('storeName', e.target.value)} />
              <Input className={styles.campoPainel}
                rotulo="WhatsApp de suporte"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder={formatarTelefoneBr(WHATSAPP_SUPORTE)}
                dica="Em branco, vale o número padrão do sistema."
                value={form.whatsapp}
                erro={erros.whatsapp}
                onChange={(e) => mudar('whatsapp', mascararTelefone(e.target.value))}
              />
              <Input className={styles.campoPainel}
                classeCampo={styles.largo}
                rotulo="E-mail para respostas"
                type="email"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="contato@seudominio.com.br"
                dica="Quando o cliente responde um e-mail do pedido, a mensagem chega aqui."
                value={form.replyToEmail}
                erro={erros.replyToEmail}
                onChange={(e) => mudar('replyToEmail', e.target.value)}
              />
              <Input className={styles.campoPainel} rotulo="Frase do rodapé" obrigatorio value={form.footerPhrase} erro={erros.footerPhrase} maxLength={120} onChange={(e) => mudar('footerPhrase', e.target.value)} />
            </div>
          </Secao>

          <Secao
            id="pedidos"
            titulo="Pedidos e produção"
            resumo={`${entregas || 'sem entrega'} · estoque baixo em ${form.lowStockThreshold || '–'} · ${form.ordersPaused ? 'pedidos pausados' : 'pedidos abertos'}`}
            aberta={abertas.pedidos}
            alternar={() => alternarSecao('pedidos')}
            temErro={temErroNa('pedidos', erros)}
          >
            <div className={styles.grade}>
              <Input className={styles.campoPainel}
                rotulo="Estoque baixo a partir de (unidades)"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                dica="O painel avisa quando uma variação chegar neste número. Itens sob encomenda não entram."
                value={form.lowStockThreshold}
                erro={erros.lowStockThreshold}
                onChange={(e) => mudar('lowStockThreshold', e.target.value)}
              />
            </div>

            <fieldset className={styles.grupo}>
              <legend className={styles.legenda}>Formas de entrega</legend>
              <p className={styles.nota}>
                Retirada na loja {form.allowPickup ? 'ligada' : 'desligada'}. Ligar, endereço e horário ficam em{' '}
                <Link to="/admin/frete?aba=retirada">Frete e retirada</Link>.
              </p>
              <Interruptor
                titulo="Entrega em Cabedelo e João Pessoa"
                descricao="Bairros e valores ficam em Frete e retirada."
                ligado={form.allowDelivery}
                onMudar={(v) => {
                  mudar('allowDelivery', v)
                  setErros((e) => ({ ...e, allowPickup: undefined }))
                }}
              />
              {(erros.allowPickup || erros.allowDelivery) && (
                <p className={styles.erroGrupo} role="alert">
                  {erros.allowPickup ?? erros.allowDelivery}
                </p>
              )}
            </fieldset>

            <div className={styles.pausa}>
              <Interruptor
                titulo="Pausar novos pedidos"
                descricao="A loja continua aberta para ver os produtos, mas ninguém consegue finalizar uma compra."
                ligado={form.ordersPaused}
                onMudar={(v) => mudar('ordersPaused', v)}
              />
              <Input className={styles.campoPainel}
                rotulo="Aviso mostrado durante a pausa"
                placeholder="Estamos de férias. Os pedidos voltam em breve."
                dica="Sem texto, o cliente vê um aviso padrão."
                value={form.pausedMessage}
                erro={erros.pausedMessage}
                maxLength={200}
                disabled={!form.ordersPaused}
                onChange={(e) => mudar('pausedMessage', e.target.value)}
              />
            </div>
          </Secao>

          <Secao
            id="upload"
            titulo="Upload de arte"
            resumo={`${form.maxArtSizeMb || '–'} MB · PNG, JPG${form.acceptedArtTypes.includes('webp') ? ' e WEBP' : ''}`}
            aberta={abertas.upload}
            alternar={() => alternarSecao('upload')}
            temErro={temErroNa('upload', erros)}
          >
            <div className={styles.grade}>
              <Input className={styles.campoPainel}
                rotulo="Tamanho máximo por arquivo (MB)"
                type="number"
                inputMode="numeric"
                min={1}
                max={TAMANHO_ARTE_TETO_MB}
                step={1}
                dica={`De 1 a ${TAMANHO_ARTE_TETO_MB} MB. O editor do site já limita as fotos do cliente a 10 MB.`}
                value={form.maxArtSizeMb}
                erro={erros.maxArtSizeMb}
                onChange={(e) => mudar('maxArtSizeMb', e.target.value)}
              />
            </div>
            <fieldset className={styles.grupo}>
              <legend className={styles.legenda}>Formatos aceitos</legend>
              <div className={styles.formatos}>
                {(['png', 'jpg', 'webp'] as const).map((formato) => {
                  const fixo = formato !== 'webp'
                  const marcado = fixo || form.acceptedArtTypes.includes(formato)
                  return (
                    <label key={formato} className={styles.formato} data-marcado={marcado || undefined}>
                      <input
                        type="checkbox"
                        checked={marcado}
                        disabled={fixo}
                        onChange={() =>
                          mudar(
                            'acceptedArtTypes',
                            FORMATOS_ARTE.filter((f) =>
                              f === 'webp' ? !marcado : f === 'png' || f === 'jpg' || form.acceptedArtTypes.includes(f),
                            ),
                          )
                        }
                      />
                      {ROTULO_FORMATO[formato]}
                    </label>
                  )
                })}
              </div>
              {erros.acceptedArtTypes && (
                <p className={styles.erroGrupo} role="alert">
                  {erros.acceptedArtTypes}
                </p>
              )}
              <p className={styles.nota}>PNG e JPG ficam sempre ligados: o editor do site usa os dois.</p>
              <p className={styles.nota}>Os rascunhos do editor são apagados sozinhos depois de 1 dia. As artes de pedidos ficam guardadas.</p>
            </fieldset>
          </Secao>

          <Secao id="conta" titulo="Minha conta" resumo={emailDeAcesso || 'Acesso ao painel'} aberta={abertas.conta} alternar={() => alternarSecao('conta')}>
            <dl className={styles.fatos}>
              <div>
                <dt>E-mail de acesso</dt>
                <dd>{emailDeAcesso || '—'}</dd>
              </div>
              <div>
                <dt>Quem usa</dt>
                <dd>A Layne e as funcionárias, com o mesmo login.</dd>
              </div>
              <div>
                <dt>Senha</dt>
                <dd>É definida no servidor. Para trocar, peça ao suporte do site.</dd>
              </div>
            </dl>
          </Secao>
        </div>

        <Previa form={form} />
      </div>

      <AvisoFlutuante aviso={aviso} />
    </>
  )
}

function temErroNa(secao: SecaoConfiguracoes, erros: ErrosFormulario) {
  return (Object.keys(erros) as (keyof FormularioConfiguracoes)[]).some((c) => erros[c] && SECAO_DO_CAMPO[c] === secao)
}

/* ---------------------------------------------------------------------------------------------- */

function Secao({
  id,
  titulo,
  resumo,
  aberta,
  alternar,
  temErro,
  children,
}: {
  id: string
  titulo: string
  resumo: string
  aberta: boolean
  alternar: () => void
  temErro?: boolean
  children: ReactNode
}) {
  const idCorpo = useId()
  return (
    <section className={styles.secao} data-aberta={aberta || undefined} aria-labelledby={`${idCorpo}-titulo`} id={`secao-${id}`}>
      <h2 className={styles.secaoTitulo} id={`${idCorpo}-titulo`}>
        <button type="button" className={styles.secaoBotao} aria-expanded={aberta} aria-controls={idCorpo} onClick={alternar}>
          <span className={styles.secaoNome}>
            {titulo}
            {temErro && <span className={styles.selo}>Corrigir</span>}
          </span>
          <span className={styles.secaoResumo}>{resumo}</span>
          <svg className={styles.seta} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </h2>
      <div className={styles.secaoCorpo} id={idCorpo} role="region" aria-labelledby={`${idCorpo}-titulo`} inert={!aberta}>
        <div className={styles.secaoInterno}>
          <div className={styles.secaoConteudo}>{children}</div>
        </div>
      </div>
    </section>
  )
}

function Interruptor({ titulo, descricao, ligado, onMudar }: { titulo: string; descricao: string; ligado: boolean; onMudar: (ligado: boolean) => void }) {
  return (
    <label className={styles.interruptor}>
      <input type="checkbox" role="switch" className={styles.chave} checked={ligado} onChange={(e) => onMudar(e.target.checked)} />
      <span className={styles.interruptorTexto}>
        <strong>{titulo}</strong>
        <span>{descricao}</span>
      </span>
    </label>
  )
}

/* ---------------------------------------------------------------------------------------------- */

function Faltando({ children }: { children: string }) {
  return <span className={styles.falta}>{children}</span>
}

/** O que o cliente vê com os dados digitados: o e-mail de "pronto para retirada" e o rodapé da loja. */
function Previa({ form }: { form: FormularioConfiguracoes }) {
  const nome = form.storeName.trim() || 'Layne Personalizados'
  const endereco = form.pickupAddress.trim()
  const horario = form.pickupHours.trim()
  const digitos = form.whatsapp.replace(/\D/g, '')
  const zap = digitos.length === 10 || digitos.length === 11 ? formatarTelefoneBr(digitos) : formatarTelefoneBr(WHATSAPP_SUPORTE)
  const zapPadrao = digitos.length !== 10 && digitos.length !== 11
  const entrega =
    form.allowPickup && form.allowDelivery ? 'Envio ou retirada' : form.allowPickup ? 'Só retirada na loja' : 'Só envio para o seu endereço'

  return (
    <aside className={styles.previa} aria-label="Prévia do que o cliente vê">
      <figure className={styles.cartaoPrevia}>
        <figcaption className={styles.legendaPrevia}>E-mail · pedido pronto para retirada</figcaption>
        <div className={styles.email}>
          <p className={styles.emailLoja}>{nome}</p>
          <p className={styles.emailTitulo}>Seu pedido está pronto para retirada</p>
          <p>Você já pode retirar o pedido na loja.</p>
          <p className={styles.emailDados}>
            <span>
              <b>Onde:</b> {endereco ? <span className={styles.quebra}>{endereco}</span> : <Faltando>falta o endereço</Faltando>}
            </span>
            <span>
              <b>Quando:</b> {horario || <Faltando>falta o horário</Faltando>}
            </span>
          </p>
          <p className={styles.emailRodape}>
            Dúvidas? Fale com a gente pelo WhatsApp <span className={styles.semQuebra}>{zap}</span>
            {zapPadrao && <small> (número padrão do sistema)</small>}
          </p>
        </div>
      </figure>

      <figure className={styles.cartaoPrevia}>
        <figcaption className={styles.legendaPrevia}>Rodapé da loja</figcaption>
        <div className={styles.rodape}>
          <strong>{nome}</strong>
          <dl>
            <div>
              <dt>Atendimento</dt>
              <dd>
                WhatsApp <span className={styles.semQuebra}>{zap}</span>
              </dd>
            </div>
            <div>
              <dt>Entrega</dt>
              <dd>{entrega}</dd>
            </div>
          </dl>
          <p>{form.footerPhrase.trim() || <Faltando>falta a frase</Faltando>}</p>
        </div>
      </figure>

      {form.ordersPaused && (
        <figure className={styles.cartaoPrevia}>
          <figcaption className={styles.legendaPrevia}>Aviso no checkout</figcaption>
          <p className={styles.pausado} role="status">
            {form.pausedMessage.trim() || 'A loja não está recebendo novos pedidos agora. Volte em breve.'}
          </p>
        </figure>
      )}
    </aside>
  )
}
