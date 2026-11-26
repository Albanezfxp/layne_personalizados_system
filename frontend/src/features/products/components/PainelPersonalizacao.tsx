import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { Icone } from '../../../components/ui/Icone'
import { cx } from '../../../utils/texto'
import { estiloCor } from '../estiloCor'
import {
  ACEITA_IMAGEM,
  LADO_MIN_RECOMENDADO,
  LIMITE_TEXTO,
  TAMANHO_MAX_MB,
  TINTAS,
  type PersonalizacaoRapida,
} from '../usePersonalizacaoRapida'
import styles from './PainelPersonalizacao.module.css'
import { PosicionadorEstampa } from './PosicionadorEstampa'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

interface PainelPersonalizacaoProps {
  previa: PersonalizacaoRapida
  className?: string
}

/** "Personalização rápida": nome, cor do texto e imagem aplicados na prévia de todos os produtos. */
export function PainelPersonalizacao({ previa, className }: PainelPersonalizacaoProps) {
  const id = useId()
  const arquivoRef = useRef<HTMLInputElement>(null)
  const [arrastando, setArrastando] = useState(false)
  const { imagem } = previa

  function aoEscolherArquivo(evento: ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    if (arquivo) void previa.escolherImagem(arquivo)
    // Permite escolher o mesmo arquivo de novo depois de removê-lo.
    evento.target.value = ''
  }

  function aoArrastar(evento: DragEvent<HTMLLabelElement>) {
    evento.preventDefault()
    setArrastando(evento.type !== 'dragleave')
  }

  function aoSoltar(evento: DragEvent<HTMLLabelElement>) {
    evento.preventDefault()
    setArrastando(false)
    const arquivo = evento.dataTransfer.files[0]
    if (arquivo) void previa.escolherImagem(arquivo)
  }

  return (
    <section className={cx(styles.painel, className)} aria-labelledby={`${id}-titulo`}>
      <div className={styles.topo}>
        <h2 id={`${id}-titulo`} className={styles.titulo}>
          <span className={styles.gotaTitulo} aria-hidden="true" />
          Personalização rápida
        </h2>
        {previa.ativa && (
          <button type="button" className={styles.limpar} onClick={previa.limpar}>
            Limpar
          </button>
        )}
      </div>
      <p className={styles.lead}>
        Veja seu nome ou sua arte em todos os produtos e ajuste a posição. No editor você ainda escolhe a fonte.
      </p>

      <div className={styles.campo}>
        <div className={styles.campoTopo}>
          <label htmlFor={`${id}-texto`} className={styles.rotulo}>
            Nome ou frase
          </label>
          <span id={`${id}-limite`} className={styles.contador}>
            {previa.texto.length}/{LIMITE_TEXTO}
            <span className="sr-only"> caracteres</span>
          </span>
        </div>
        <Input
          id={`${id}-texto`}
          value={previa.texto}
          maxLength={LIMITE_TEXTO}
          onChange={(e) => previa.definirTexto(e.target.value)}
          placeholder="Ex.: Ana, Equipe 2026"
          autoComplete="off"
          enterKeyHint="done"
          aria-describedby={`${id}-limite`}
        />
      </div>

      <fieldset className={styles.tintas}>
        <legend className={styles.rotulo}>Cor do texto</legend>
        <div className={styles.gotas}>
          {TINTAS.map((opcao) => (
            <label key={opcao.id} className={styles.tinta} title={opcao.nome}>
              <input
                type="radio"
                name={`${id}-tinta`}
                className={styles.tintaInput}
                checked={previa.tinta.id === opcao.id}
                onChange={() => previa.definirTinta(opcao.id)}
              />
              <span className={styles.gota} style={estiloCor(opcao)} aria-hidden="true" />
              <span className="sr-only">{opcao.nome}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.campo}>
        <span className={styles.rotulo} id={`${id}-imagem-rotulo`}>
          Imagem ou logo <span className={styles.opcional}>(opcional)</span>
        </span>
        <input
          ref={arquivoRef}
          id={`${id}-arquivo`}
          type="file"
          accept={ACEITA_IMAGEM}
          className={cx('sr-only', styles.arquivoInput)}
          onChange={aoEscolherArquivo}
          aria-labelledby={`${id}-imagem-rotulo ${id}-enviar`}
          aria-describedby={`${id}-dica`}
        />

        {imagem ? (
          <div className={styles.arquivo}>
            <img src={imagem.url} alt="" className={styles.miniatura} />
            <div className={styles.arquivoInfo}>
              <p className={styles.arquivoNome} title={imagem.nome}>
                {imagem.nome}
              </p>
              <p className={styles.arquivoMeta}>
                {imagem.largura} × {imagem.altura} px
              </p>
            </div>
            <button type="button" className={styles.trocar} onClick={() => arquivoRef.current?.click()}>
              Trocar
            </button>
            <Button
              variante="contorno" tamanho="icone" className={styles.remover}
              onClick={previa.removerImagem}
              aria-label="Remover imagem"
              title="Remover imagem"
            >
              <Icone nome="fechar" tamanho={18} />
            </Button>
          </div>
        ) : (
          <label
            htmlFor={`${id}-arquivo`}
            className={cx(styles.soltar, arrastando && styles.soltarAtivo)}
            onDragEnter={aoArrastar}
            onDragOver={aoArrastar}
            onDragLeave={aoArrastar}
            onDrop={aoSoltar}
          >
            <Icone nome="imagem" tamanho={24} className={styles.soltarIcone} />
            <span className={styles.soltarTexto}>
              <span id={`${id}-enviar`} className={styles.soltarTitulo}>
                {previa.carregando ? 'Abrindo imagem…' : 'Enviar imagem'}
              </span>
              <span className={styles.soltarDica}>PNG, JPG ou WebP, até {TAMANHO_MAX_MB} MB</span>
            </span>
          </label>
        )}

        <div aria-live="polite">
          {previa.erroImagem && (
            <p role="alert" className={styles.erro}>{previa.erroImagem}</p>
          )}
          {imagem?.baixaResolucao && (
            <p role="alert" className={styles.alerta}>
              Imagem pequena: pode sair borrada na impressão. Se tiver, envie uma com pelo menos{' '}
              {LADO_MIN_RECOMENDADO} px.
            </p>
          )}
        </div>
        <p id={`${id}-dica`} className={styles.dica}>
          A imagem fica só no seu aparelho até você fazer o pedido.
        </p>
      </div>

      <PosicionadorEstampa previa={previa} />

      <p className={styles.nota}>
        <Icone nome="area" tamanho={18} className={styles.notaIcone} />
        Prévia aproximada: na caneca a arte dá a volta; aqui ela aparece plana.
      </p>
    </section>
  )
}
