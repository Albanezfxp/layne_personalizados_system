import canecaCoracoes400 from '../../assets/images/hero/01-caneca-coracoes-400.webp'
import canecaCoracoes800 from '../../assets/images/hero/01-caneca-coracoes-800.webp'
import copoTermico400 from '../../assets/images/hero/02-copo-termico-floral-400.webp'
import copoTermico800 from '../../assets/images/hero/02-copo-termico-floral-800.webp'
import coposFesta400 from '../../assets/images/hero/03-copos-festa-400.webp'
import coposFesta800 from '../../assets/images/hero/03-copos-festa-800.webp'
import squeeze400 from '../../assets/images/hero/04-squeeze-ondas-400.webp'
import squeeze800 from '../../assets/images/hero/04-squeeze-ondas-800.webp'
import xicaraPresente400 from '../../assets/images/hero/05-xicara-presente-400.webp'
import xicaraPresente800 from '../../assets/images/hero/05-xicara-presente-800.webp'
import canecaTaca400 from '../../assets/images/hero/06-caneca-preta-taca-400.webp'
import canecaTaca800 from '../../assets/images/hero/06-caneca-preta-taca-800.webp'

/*
 * Fotos do carrossel do hero (geradas por IA no Figma para a fase de protótipo, 4:5, WebP 400w/800w).
 * Trocar pelas fotos reais dos produtos da Layne quando chegarem.
 */

export interface FotoVitrine {
  id: string
  alt: string
  src: string
  src2x: string
}

export const FOTOS_VITRINE: FotoVitrine[] = [
  {
    id: 'caneca-coracoes',
    alt: 'Caneca branca estampada com corações coloridos',
    src: canecaCoracoes400,
    src2x: canecaCoracoes800,
  },
  {
    id: 'copo-termico',
    alt: 'Copo térmico rosa com gravação de flores em traço fino',
    src: copoTermico400,
    src2x: copoTermico800,
  },
  {
    id: 'copos-festa',
    alt: 'Copos long drink rosa, azul e amarelo com desenhos de estrela, coração e sol',
    src: coposFesta400,
    src2x: coposFesta800,
  },
  {
    id: 'squeeze',
    alt: 'Squeeze de alumínio verde com estampa de ondas amarelas e brancas',
    src: squeeze400,
    src2x: squeeze800,
  },
  {
    id: 'xicara-presente',
    alt: 'Xícara de café com pires e caixa de presente kraft com laço rosa',
    src: xicaraPresente400,
    src2x: xicaraPresente800,
  },
  {
    id: 'caneca-taca',
    alt: 'Caneca preta com flor colorida e taça de gin com desenho de limões',
    src: canecaTaca400,
    src2x: canecaTaca800,
  },
]
