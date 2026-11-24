import { Link } from 'react-router-dom'
import { Logo } from '../../components/layout/Logo'
import { Icone } from '../../components/ui/Icone'
import { PROPOSTAS, type IdProposta } from './propostas'
import styles from './CatalogoIndexPage.module.css'

/** Miniatura esquemática de cada layout, desenhada com os tokens da paleta. */
function EsquemaProposta({ id }: { id: IdProposta }) {
  const grade = (colunas: number, linhas: number, x0: number, y0: number, w: number, h: number, passoX: number, passoY: number) =>
    Array.from({ length: colunas * linhas }, (_, i) => {
      const x = x0 + (i % colunas) * passoX
      const y = y0 + Math.floor(i / colunas) * passoY
      return <rect key={i} x={x} y={y} width={w} height={h} rx="2" className={styles.eSup} />
    })

  return (
    <svg className={styles.esquema} viewBox="0 0 160 100" aria-hidden="true" focusable="false">
      {id === 'v1' && (
        <>
          <rect x="8" y="8" width="144" height="30" rx="4" className={styles.eSup} />
          <rect x="14" y="13" width="56" height="11" rx="2" className={styles.eTexto} />
          <rect x="14" y="28" width="48" height="6" rx="3" className={styles.eCampo} />
          <rect x="108" y="16" width="12" height="16" rx="2" className={styles.eAzul} />
          <rect x="123" y="12" width="15" height="20" rx="2" className={styles.eAcao} />
          {[46, 52, 58, 64, 70].map((y) => (
            <rect key={y} x="8" y={y} width="20" height="2.5" rx="1.25" className={styles.eLinha} />
          ))}
          {grade(4, 2, 34, 44, 26, 18, 30, 27)}
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={34 + i * 30} y="64" width="18" height="2.5" rx="1.25" className={styles.eAcao} />
          ))}
        </>
      )}
      {id === 'v2' && (
        <>
          <rect x="8" y="8" width="144" height="22" rx="4" className={styles.eSup} />
          <rect x="14" y="13" width="42" height="5" rx="1.5" className={styles.eTexto} />
          <rect x="14" y="21" width="20" height="4" rx="2" className={styles.eTexto} />
          {['eAcao', 'eRoxo', 'eAzul', 'eVerde', 'eAmarelo', 'eCampo'].map((c, i) => (
            <rect key={c} x={84 + i * 11} y="14" width="9" height="11" rx="1.5" className={styles[c]} />
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={8 + i * 23} y="35" width="20" height="5" rx="2.5" className={i === 0 ? styles.eAcao : styles.eCampo} />
          ))}
          {[47, 53, 59].map((y) => (
            <rect key={y} x="8" y={y} width="26" height="2.5" rx="1.25" className={styles.eLinha} />
          ))}
          {['eAcao', 'eAzul', 'eVerde', 'eRoxo'].map((c, i) => (
            <circle key={c} cx={10 + i * 6} cy="68" r="2" className={styles[c]} />
          ))}
          {grade(3, 2, 42, 46, 34, 17, 38, 26)}
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={45 + i * 38} cy="66" r="1.6" className={styles.eAcao} />
          ))}
        </>
      )}
      {id === 'v3' && (
        <>
          <rect x="8" y="8" width="38" height="8" rx="2" className={styles.eTexto} />
          {[24, 33, 42, 51].map((y) => (
            <rect key={y} x="8" y={y} width="30" height="6" rx="1.5" className={styles.eCampo} />
          ))}
          {grade(3, 2, 46, 22, 32, 30, 36, 40)}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const x = 46 + (i % 3) * 36
            const y = 22 + Math.floor(i / 3) * 40
            return (
              <g key={i}>
                <rect x={x + 3} y={y + 23} width="16" height="4" rx="2" className={styles.eAcao} />
                <circle cx={x + 28} cy={y + 35} r="3" className={styles.eTexto} />
              </g>
            )
          })}
        </>
      )}
      {id === 'v4' && (
        <>
          <rect x="8" y="8" width="92" height="14" rx="1.5" className={styles.eTexto} />
          <rect x="103" y="8" width="8" height="5" rx="1" className={styles.eAcao} />
          <path d="M0 30h160M0 39h160M40 30v9M126 30v9M0 69.5h160M40 39v61M80 39v61M120 39v61" className={styles.eTraco} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const cx = 20 + (i % 4) * 40
            const y = 45 + Math.floor(i / 4) * 31
            return (
              <g key={i}>
                <rect x={cx - 5} y={y} width="10" height="13" rx="1.5" className={styles.eLinha} />
                <rect x={cx - 9} y={y + 17} width="18" height="2" rx="1" className={styles.eTexto} />
                <rect x={cx - 6} y={y + 21} width="12" height="2" rx="1" className={styles.eAcao} />
              </g>
            )
          })}
        </>
      )}
      {id === 'v5' && (
        <>
          <rect x="8" y="8" width="48" height="84" rx="4" className={styles.eSup} />
          <rect x="13" y="14" width="34" height="5" rx="1.5" className={styles.eTexto} />
          <rect x="13" y="22" width="26" height="3" rx="1.5" className={styles.eLinha} />
          <rect x="13" y="31" width="38" height="9" rx="2" className={styles.eCampo} />
          {['eAcao', 'eAzul', 'eVerde', 'eRoxo', 'eTexto'].map((c, i) => (
            <circle key={c} cx={17 + i * 7} cy="49" r="2.6" className={styles[c]} />
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const x = 62 + (i % 3) * 32
            const y = 8 + Math.floor(i / 3) * 44
            return (
              <g key={i}>
                <rect x={x} y={y} width="28" height="25" rx="3" className={styles.eSup} />
                <rect x={x + 8} y={y + 7} width="12" height="11" rx="1" className={styles.eTracejado} />
                <rect x={x} y={y + 29} width="28" height="6" rx="3" className={styles.eAcao} />
              </g>
            )
          })}
        </>
      )}
    </svg>
  )
}

export default function CatalogoIndexPage() {
  return (
    <div className={styles.pagina}>
      <title>Propostas de catálogo · Layne Personalizados</title>
      <meta name="robots" content="noindex" />
      <header className={styles.topo}>
        <Logo variante="completa" className={styles.logo} />
      </header>

      <main className={styles.conteudo}>
        <h1 className={styles.titulo}>Cinco propostas para o catálogo</h1>
        <p className={styles.intro}>
          Mesma paleta da logo, mesmas fontes (Montserrat e Nunito Sans) e os mesmos produtos de exemplo. Em todas
          funcionam a busca, o filtro por categoria e os botões Personalizar e Adicionar ao carrinho. Abra no celular
          também e compare.
        </p>

        <ol className={styles.lista}>
          {PROPOSTAS.map((proposta) => (
            <li key={proposta.id}>
              <Link to={proposta.rota} className={styles.cartao}>
                <span className={styles.miniatura}>
                  <EsquemaProposta id={proposta.id} />
                </span>
                <span className={styles.cabecalhoCartao}>
                  <span className={styles.numero}>{proposta.numero}</span>
                  <span className={styles.nome}>{proposta.nome}</span>
                </span>
                <span className={styles.resumo}>{proposta.resumo}</span>
                <span className={styles.rota}>
                  {proposta.rota}
                  <Icone nome="seta-direita" tamanho={18} />
                </span>
              </Link>
            </li>
          ))}
        </ol>

        <p className={styles.nota}>
          <Link to="/catalogo">Ver o catálogo principal</Link>, que junta as partes escolhidas das propostas.{' '}
          Produtos, preços, cores e áreas de impressão são dados de exemplo. As imagens são desenhos provisórios até
          chegarem as fotos reais. Personalizar e o carrinho só mostram um aviso: o editor 2D e o checkout são as
          próximas etapas.
        </p>
      </main>
    </div>
  )
}
