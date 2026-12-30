import { Maximize2, Minimize2 } from 'lucide-react'
import type { Ref } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { SignatureClearButton } from './signature-clear-button'
import { SignaturePad, type SignaturePadHandle } from './signature-pad'

type WorkspaceState = {
  expanded: boolean
  signature: string | null
  pending: boolean
  error: unknown
}

type WorkspaceActions = {
  enter: () => void
  leave: () => void
  clear: () => void
  cancel: () => void
  confirm: (signature: string) => void
}

function SignatureActions({
  signature,
  pending,
  floating = false,
  onCancel,
  onConfirm,
}: {
  signature: string | null
  pending: boolean
  floating?: boolean
  onCancel: () => void
  onConfirm: (signature: string) => void
}) {
  const buttonClass = cn(
    'min-h-11',
    floating && 'pointer-events-auto bg-background/90 backdrop-blur',
  )
  return (
    <div
      className={cn(
        'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
        floating ? 'items-stretch' : 'mt-auto',
      )}
    >
      <Button
        type="button"
        variant="outline"
        className={buttonClass}
        disabled={pending}
        onClick={onCancel}
      >
        Cancelar
      </Button>
      <Button
        type="button"
        className={cn(buttonClass, floating && 'shadow-lg')}
        disabled={!signature || pending}
        onClick={() => {
          if (signature) onConfirm(signature)
        }}
      >
        {pending ? 'Firmando…' : 'Firmar y entregar'}
      </Button>
    </div>
  )
}

function ExpandedOverlay({
  state,
  actions,
}: {
  state: WorkspaceState
  actions: WorkspaceActions
}) {
  const { signature, pending, error } = state
  const floatingClass =
    'pointer-events-auto min-h-11 bg-background/90 backdrop-blur'
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-3 p-3 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className={floatingClass}
          onClick={actions.leave}
        >
          <Minimize2 aria-hidden="true" />
          Salir
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className={floatingClass}
          disabled={pending || !signature}
          onClick={actions.clear}
        >
          Limpiar firma
        </Button>
      </div>
      {error ? (
        <div className="pointer-events-auto self-center">
          <ErrorAlert error={error} />
        </div>
      ) : null}
      <SignatureActions
        signature={signature}
        pending={pending}
        floating
        onCancel={actions.cancel}
        onConfirm={actions.confirm}
      />
    </div>
  )
}

function FullscreenToggle({ onEnter }: { onEnter: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="min-h-11"
      onClick={onEnter}
    >
      <Maximize2 aria-hidden="true" />
      Pantalla completa
    </Button>
  )
}

export function SignatureWorkspace({
  state,
  padRef,
  onChange,
  actions,
}: {
  state: WorkspaceState
  padRef: Ref<SignaturePadHandle>
  onChange: (signature: string | null) => void
  actions: WorkspaceActions
}) {
  const { expanded, signature, pending, error } = state
  return (
    <div
      className={
        expanded
          ? 'relative flex min-h-0 flex-1 flex-col'
          : 'flex min-h-[55svh] flex-col gap-4'
      }
    >
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2',
          expanded && 'hidden',
        )}
      >
        <p className="text-sm text-muted-foreground">
          Firme en el recuadro con el mouse, el dedo o un lápiz.
        </p>
        <FullscreenToggle onEnter={actions.enter} />
      </div>
      <SignaturePad
        ref={padRef}
        onChange={onChange}
        disabled={pending}
        expanded={expanded}
      />
      {expanded ? (
        <ExpandedOverlay state={state} actions={actions} />
      ) : (
        <>
          <SignatureClearButton
            disabled={pending || !signature}
            onClick={actions.clear}
          />
          {error ? <ErrorAlert error={error} /> : null}
          <SignatureActions
            signature={signature}
            pending={pending}
            onCancel={actions.cancel}
            onConfirm={actions.confirm}
          />
        </>
      )}
    </div>
  )
}
