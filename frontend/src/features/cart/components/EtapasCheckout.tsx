import { useEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Icone, type NomeIcone } from '../../../components/ui/Icone'
import { cx } from '../../../utils/texto'
import { buscarBairro, normalizarNome, type EstadoAreaEntrega } from '../areaEntrega'
import type { DadosCheckout, FormaPagamento, TipoEntrega } from '../tipos'
import { buscarCep, mascararCep, mascararWhatsapp, soDigitos, type CampoCheckout, type ErrosCheckout } from '../validacao'
import styles from './EtapasCheckout.module.css'

/*
 * As três etapas do checkout (dados, entrega, pagamento) numa coluna só.
 *
 * Animação de entrada ("A Gota de Tinta"): uma gota cai sobre o marcador da etapa 1, o fio de
 * tinta escorre pela lateral e cada etapa se revela quando o fio chega ao seu marcador.
 * Tudo em CSS (transform, opacity e clip-path); com movimento reduzido, aparece direto.
 */

interface EtapasCheckoutProps {
  dados: DadosCheckout
  erros: ErrosCheckout
  onCampo: <C extends CampoCheckout>(campo: C, valor: DadosCheckout[C]) => void
  onSair: (campo: CampoCheckout) => void
  /** Texto do frete na opção de entrega (ex.: "R$ 6,00"). */
  textoFrete: string
  /** Bairros atendidos e seus fretes. */
  areaEntrega: EstadoAreaEntrega
  /** A loja aceita retirada? Desligada nas Configurações, a opção some. */
  permiteRetirada?: boolean
  /** A loja faz entrega? Desligada nas Configurações, a opção some. */
  permiteEntrega?: boolean
  /** Botão de finalizar (vive no fim do fio de tinta). */
  rodape: ReactNode
}

const ETAPAS = [
  { id: 'dados', titulo: 'Seus dados', tinta: 'azul' },
  { id: 'entrega', titulo: 'Entrega', tinta: 'verde' },
  { id: 'pagamento', titulo: 'Pagamento', tinta: 'roxo' },
] as const

export function EtapasCheckout({
  dados,
  erros,
  onCampo,
  onSair,
  textoFrete,
  areaEntrega,
  permiteRetirada = true,
  permiteEntrega = true,
  rodape,
}: EtapasCheckoutProps) {
  const entrega = dados.entrega === 'ENTREGA'

  // CEP completo: preenche rua, bairro, cidade e UF com o que o ViaCEP encontrar.
  // Só um CEP novo dispara a consulta (o callback fica numa ref para não repetir a busca).
  const cepDigitos = soDigitos(dados.cep)
  const [cepConsultado, setCepConsultado] = useState('')
  const buscandoCep = entrega && cepDigitos.length === 8 && cepConsultado !== cepDigitos
  const onCampoRef = useRef(onCampo)
  useEffect(() => {
    onCampoRef.current = onCampo
  })
  useEffect(() => {
    if (!entrega || cepDigitos.length !== 8) return
    const controle = new AbortController()
    buscarCep(cepDigitos, controle.signal).then((endereco) => {
      if (controle.signal.aborted) return
      setCepConsultado(cepDigitos)
      if (!endereco) return
      if (endereco.rua) onCampoRef.current('rua', endereco.rua)
      // Cidade e bairro valem como o CEP informar; a lista abaixo mostra se atendemos.
      onCampoRef.current('cidade', endereco.cidade)
      onCampoRef.current('bairro', endereco.bairro)
    })
    return () => controle.abort()
  }, [cepDigitos, entrega])

  const dadosCompletos = Boolean(dados.nome && dados.whatsapp && dados.email && !erros.nome && !erros.whatsapp && !erros.email)
  const enderecoCompleto =
    !entrega ||
    (['cep', 'rua', 'numero', 'bairro', 'cidade'] as const).every((c) => dados[c].trim() && !erros[c])
  const cidades = [...new Set(areaEntrega.areas.map((a) => a.cidade))]
  const cidade = cidades.find((c) => normalizarNome(c) === normalizarNome(dados.cidade)) ?? ''
  const bairros = areaEntrega.areas.filter((a) => a.cidade === cidade).map((a) => a.bairro)
  const bairro = buscarBairro(areaEntrega.areas, dados.cidade, dados.bairro)?.bairro ?? ''
  const foraDaArea = areaEntrega.areas.length > 0 && Boolean(dados.cidade) && !cidade
  // Uma etapa só ganha o ✓ quando as anteriores também estão completas (o fio “preenche” em ordem).
  const concluidas = [dadosCompletos, dadosCompletos && enderecoCompleto, false]

  return (
    <div className={styles.etapas}>
      <svg className={styles.gota} viewBox="0 0 24 32" aria-hidden="true" focusable="false">
        <path d="M12 1.5C12 1.5 3 13.2 3 20.2a9 9 0 0 0 18 0C21 13.2 12 1.5 12 1.5z" />
        <ellipse cx="8.6" cy="20.5" rx="2" ry="3.2" className={styles.brilho} />
      </svg>

      {ETAPAS.map((etapa, i) => (
        <section
          key={etapa.id}
          className={styles.etapa}
          style={{ '--i': i } as CSSProperties}
          aria-labelledby={`etapa-${etapa.id}`}
        >
          <span className={cx(styles.marcador, concluidas[i] && styles.marcadorFeito)} data-tinta={etapa.tinta} aria-hidden="true">
            {concluidas[i] ? <Icone nome="check" tamanho={16} /> : i + 1}
          </span>
          <div className={styles.conteudo}>
            <h2 id={`etapa-${etapa.id}`} className={styles.titulo} tabIndex={-1}>
              {etapa.titulo}
            </h2>

            {etapa.id === 'dados' && (
              <>
                <p className={styles.apoio}>Só o essencial para a Layne falar com você sobre o pedido.</p>
                <div className={styles.grade}>
                  <Campo
                    campo="nome"
                    rotulo="Nome completo"
                    erro={erros.nome}
                    largo
                    value={dados.nome}
                    onChange={(e) => onCampo('nome', e.target.value)}
                    onBlur={() => onSair('nome')}
                    autoComplete="name"
                    enterKeyHint="next"
                  />
                  <Campo
                    campo="whatsapp"
                    rotulo="WhatsApp"
                    erro={erros.whatsapp}
                    value={dados.whatsapp}
                    onChange={(e) => onCampo('whatsapp', mascararWhatsapp(e.target.value))}
                    onBlur={() => onSair('whatsapp')}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="(11) 91234-5678"
                    enterKeyHint="next"
                  />
                  <Campo
                    campo="email"
                    rotulo="E-mail"
                    dica="Para a confirmação e o acompanhamento do pedido."
                    erro={erros.email}
                    value={dados.email}
                    onChange={(e) => onCampo('email', e.target.value)}
                    onBlur={() => onSair('email')}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                  />
                </div>
              </>
            )}

            {etapa.id === 'entrega' && (
              <>
                <fieldset className={styles.opcoes}>
                  <legend className="sr-only">Como você quer receber</legend>
                  {permiteRetirada && (
                  <Opcao<TipoEntrega>
                    nome="entrega"
                    valor="RETIRADA"
                    atual={dados.entrega}
                    onEscolher={(v) => onCampo('entrega', v)}
                    icone="loja"
                    titulo="Retirar na loja"
                    descricao="Avisamos quando estiver pronto."
                    lateral="Grátis"
                  />
                  )}
                  {permiteEntrega && (
                  <Opcao<TipoEntrega>
                    nome="entrega"
                    valor="ENTREGA"
                    atual={dados.entrega}
                    onEscolher={(v) => onCampo('entrega', v)}
                    icone="caminhao"
                    titulo="Receber em casa"
                    descricao="A Layne entrega no seu endereço."
                    lateral={textoFrete}
                  />
                  )}
                </fieldset>

                <div className={cx(styles.revelar, entrega && styles.revelarAberto)} inert={!entrega}>
                  <div className={styles.revelarInterno}>
                    <div className={cx(styles.grade, styles.endereco)}>
                      <Campo
                        campo="cep"
                        rotulo="CEP"
                        erro={erros.cep}
                        value={dados.cep}
                        onChange={(e) => onCampo('cep', mascararCep(e.target.value))}
                        onBlur={() => onSair('cep')}
                        inputMode="numeric"
                        autoComplete="postal-code"
                        placeholder="00000-000"
                        carregando={buscandoCep}
                      />
                      <Campo
                        campo="rua"
                        rotulo="Rua"
                        erro={erros.rua}
                        largo
                        value={dados.rua}
                        onChange={(e) => onCampo('rua', e.target.value)}
                        onBlur={() => onSair('rua')}
                        autoComplete="address-line1"
                      />
                      <Campo
                        campo="numero"
                        rotulo="Número"
                        erro={erros.numero}
                        value={dados.numero}
                        onChange={(e) => onCampo('numero', e.target.value)}
                        onBlur={() => onSair('numero')}
                        inputMode="text"
                      />
                      <Campo
                        campo="complemento"
                        rotulo="Complemento (opcional)"
                        value={dados.complemento}
                        onChange={(e) => onCampo('complemento', e.target.value)}
                        autoComplete="address-line2"
                      />
                      <Escolha
                        campo="cidade"
                        rotulo="Cidade"
                        erro={foraDaArea ? 'Entregamos só em Cabedelo e João Pessoa.' : erros.cidade}
                        valor={cidade}
                        opcoes={cidades}
                        vazio={areaEntrega.carregando ? 'Carregando…' : 'Escolha a cidade'}
                        onValor={(v) => {
                          onCampo('cidade', v)
                          onCampo('bairro', '')
                        }}
                      />
                      <Escolha
                        campo="bairro"
                        rotulo="Bairro"
                        erro={erros.bairro}
                        valor={bairro}
                        opcoes={bairros}
                        vazio={cidade ? 'Escolha o bairro' : 'Escolha a cidade primeiro'}
                        onValor={(v) => onCampo('bairro', v)}
                      />
                      {areaEntrega.erro && (
                        <p className={styles.avisoArea} role="alert">
                          Não foi possível carregar os bairros.{' '}
                          <button type="button" onClick={areaEntrega.recarregar}>
                            Tentar de novo
                          </button>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}

            {etapa.id === 'pagamento' && (
              <fieldset className={styles.opcoes}>
                <legend className="sr-only">Forma de pagamento</legend>
                <Opcao<FormaPagamento>
                  nome="pagamento"
                  valor="PIX"
                  atual={dados.pagamento}
                  onEscolher={(v) => onCampo('pagamento', v)}
                  icone="pix"
                  titulo="Pix"
                  descricao="Ao finalizar, você recebe o link do pedido por e-mail."
                />
                <Opcao<FormaPagamento>
                  nome="pagamento"
                  valor="CARTAO"
                  atual={dados.pagamento}
                  onEscolher={(v) => onCampo('pagamento', v)}
                  icone="cartao"
                  titulo="Cartão de crédito"
                  descricao="Você digita os dados no ambiente seguro do Mercado Pago."
                />
              </fieldset>
            )}
          </div>
        </section>
      ))}

      <div className={styles.final} style={{ '--i': ETAPAS.length } as CSSProperties}>
        <span className={styles.marcadorFinal} aria-hidden="true" />
        <div className={styles.conteudo}>{rodape}</div>
      </div>
    </div>
  )
}

/* ---------- Campo de texto ---------- */

interface CampoProps extends InputHTMLAttributes<HTMLInputElement> {
  campo: CampoCheckout
  rotulo: string
  erro?: string
  dica?: string
  largo?: boolean
  carregando?: boolean
}

function Campo({ campo, rotulo, erro, dica, largo, carregando, className, ...input }: CampoProps) {
  return (
    <Input
      rotulo={rotulo}
      erro={erro}
      dica={dica}
      name={campo}
      data-campo={campo}
      classeCampo={cx(largo && styles.campoLargo, className)}
      lateral={carregando && <span className={styles.girando} aria-label="Buscando endereço" role="status" />}
      {...input}
    />
  )
}

/* ---------- Lista de escolha (mesmo seletor do filtro do painel) ---------- */

interface EscolhaProps {
  campo: CampoCheckout
  rotulo: string
  erro?: string
  valor: string
  opcoes: string[]
  vazio: string
  onValor: (valor: string) => void
}

function Escolha({ campo, rotulo, erro, valor, opcoes, vazio, onValor }: EscolhaProps) {
  return (
    <Select
      variante="suave"
      rotulo={rotulo}
      erro={erro}
      classeCampo={styles.escolha}
      name={campo}
      data-campo={campo}
      placeholder={vazio}
      value={valor}
      disabled={opcoes.length === 0}
      onChange={(e) => onValor(e.target.value)}
    >
      {opcoes.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </Select>
  )
}

/* ---------- Cartão de opção (rádio) ---------- */

interface OpcaoProps<V extends string> {
  nome: string
  valor: V
  atual: V
  onEscolher: (valor: V) => void
  icone: NomeIcone
  titulo: string
  descricao: string
  lateral?: string
}

function Opcao<V extends string>({ nome, valor, atual, onEscolher, icone, titulo, descricao, lateral }: OpcaoProps<V>) {
  const marcado = valor === atual
  return (
    <label className={cx(styles.opcao, marcado && styles.opcaoMarcada)}>
      <input
        type="radio"
        name={nome}
        value={valor}
        checked={marcado}
        onChange={() => onEscolher(valor)}
        className={styles.opcaoInput}
      />
      <span className={styles.opcaoIcone} aria-hidden="true">
        <Icone nome={icone} tamanho={22} />
      </span>
      <span className={styles.opcaoTexto}>
        <span className={styles.opcaoLinha}>
          <span className={styles.opcaoTitulo}>{titulo}</span>
          {lateral && <span className={styles.opcaoLateral}>{lateral}</span>}
        </span>
        <span className={styles.opcaoDescricao}>{descricao}</span>
      </span>
      <span className={styles.radio} aria-hidden="true" />
    </label>
  )
}
