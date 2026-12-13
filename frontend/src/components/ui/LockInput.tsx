import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { motion, useReducedMotion, type Transition } from 'framer-motion'
import { cn } from '@/lib/utils'
import styles from './LockInput.module.css'

/*
 * LockInput: campo de texto em que o foco "trava" no lugar. O anel de foco cresce do centro
 * (0.94 → 1) com mola curta e a borda passa de inativa a ativa.
 *
 * Portado de EasyUI (github.com/Surajmaurya1/easyui, licença MIT) para o padrão do projeto:
 * CSS Modules e as cores da Layne no lugar do Tailwind e das variáveis de tema do original.
 * Correções em relação ao original: onFocus/onBlur de quem usa não desligam a animação,
 * aria-describedby liga também o erro, e aria-invalid só aparece quando há erro.
 */

export interface LockInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** Rótulo visível acima do campo. */
  label?: string
  /** Texto de apoio abaixo do campo (some quando há erro). */
  description?: string
  /** Mensagem de erro; a presença dela pinta o campo de erro. */
  error?: string
  /** Ícone no início do campo. */
  leftIcon?: ReactNode
  /** Ícone (ou unidade, como "un.") no fim do campo. */
  rightIcon?: ReactNode
  /** Mostra o asterisco de obrigatório ao lado do rótulo. */
  obrigatorio?: boolean
  /** Classe do contêiner (posição na grade do formulário). */
  classeCampo?: string
}

const MOLA: Transition = { type: 'spring', stiffness: 520, damping: 34, mass: 0.6 }

export const LockInput = forwardRef<HTMLInputElement, LockInputProps>(function LockInput(
  { label, description, error, leftIcon, rightIcon, obrigatorio, classeCampo, disabled, className, id, onFocus, onBlur, ...props },
  ref,
) {
  const idGerado = useId()
  const idCampo = id ?? idGerado
  const [focado, setFocado] = useState(false)
  const reduzir = useReducedMotion()
  const transicao: Transition = reduzir ? { duration: 0 } : MOLA

  const idApoio = description && !error ? `${idCampo}-apoio` : undefined
  const idErro = error ? `${idCampo}-erro` : undefined
  const descritores = [props['aria-describedby'], idApoio, idErro].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn(styles.campo, classeCampo)}>
      {label && (
        <label htmlFor={idCampo} className={styles.rotulo}>
          {label}
          {obrigatorio && (
            <span className={styles.obrigatorio} aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
      )}

      <div className={styles.caixa} data-focado={focado || undefined} data-erro={error ? true : undefined}>
        {leftIcon && <span className={cn(styles.icone, styles.iconeEsquerda)}>{leftIcon}</span>}

        <input
          {...props}
          ref={ref}
          id={idCampo}
          disabled={disabled}
          required={obrigatorio || props.required}
          aria-invalid={error ? true : undefined}
          aria-describedby={descritores}
          onFocus={(e) => {
            setFocado(true)
            onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocado(false)
            onBlur?.(e)
          }}
          className={cn(styles.controle, leftIcon && styles.comEsquerda, rightIcon && styles.comDireita, className)}
        />

        {/* Anel de foco: cresce de 0.94 a 1, a sensação de "travar no lugar". */}
        <motion.span
          aria-hidden="true"
          className={cn(styles.camada, styles.anel)}
          initial={false}
          animate={{ opacity: focado ? 1 : 0, scale: focado ? 1 : 0.94 }}
          transition={transicao}
        />
        {/* Borda ativa por dentro, que aparece junto com o anel. */}
        <motion.span
          aria-hidden="true"
          className={cn(styles.camada, styles.bordaAtiva)}
          initial={false}
          animate={{ opacity: focado ? 1 : 0 }}
          transition={transicao}
        />

        {rightIcon && <span className={cn(styles.icone, styles.iconeDireita)}>{rightIcon}</span>}
      </div>

      {idApoio && (
        <p id={idApoio} className={styles.apoio}>
          {description}
        </p>
      )}
      {error && (
        <motion.p
          id={idErro}
          className={styles.erro}
          role="alert"
          initial={reduzir ? false : { opacity: 0, y: -2 }}
          animate={{ opacity: 1, y: 0 }}
          transition={transicao}
        >
          {error}
        </motion.p>
      )}
    </div>
  )
})
