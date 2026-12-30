import { useContext, useRef, type Ref } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ButtonGrid } from './button-grid'
import { ModalFooter, ModalFooterContext } from './modal-footer'

function SubmitButton({
  inModal,
  disabled,
  label,
  submitRef,
}: {
  inModal: boolean
  disabled: boolean
  label: string
  submitRef: Ref<HTMLButtonElement>
}) {
  const className = 'min-h-11'
  if (inModal) {
    return (
      <Button
        type="button"
        className={className}
        disabled={disabled}
        onClick={() => {
          const button =
            submitRef && 'current' in submitRef ? submitRef.current : null
          button?.click()
        }}
      >
        {label}
      </Button>
    )
  }
  return (
    <Button type="submit" className={className} disabled={disabled}>
      {label}
    </Button>
  )
}

export function FormActions({
  error,
  isPending,
  disabled = false,
  submitLabel = 'Guardar',
  pendingLabel = 'Guardando…',
  onCancel,
  className,
}: {
  error?: unknown
  isPending: boolean
  disabled?: boolean
  submitLabel?: string
  pendingLabel?: string
  onCancel: () => void
  className?: string
}) {
  const inModal = useContext(ModalFooterContext) !== null
  const submitRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      {inModal ? (
        <button
          ref={submitRef}
          type="submit"
          hidden
          disabled={isPending || disabled}
        />
      ) : null}
      <ModalFooter>
        {error ? <ErrorAlert error={error} /> : null}
        <ButtonGrid columns={2} className={cn('w-full', className)}>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onCancel}
          >
            Cancelar
          </Button>
          <SubmitButton
            inModal={inModal}
            disabled={isPending || disabled}
            label={isPending ? pendingLabel : submitLabel}
            submitRef={submitRef}
          />
        </ButtonGrid>
      </ModalFooter>
    </>
  )
}
