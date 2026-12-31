import { Ban, CheckCircle2, CircleAlert, PlusCircle } from 'lucide-react'
import type { ReactNode } from 'react'

import { mediaStatusLabels } from '../domain/labels'
import type { Media } from '../schemas'

const feedbackTones = {
  success: 'border-success/30 bg-success-soft text-success',
  danger: 'border-destructive/30 bg-destructive-soft text-destructive',
  warning: 'border-warning/30 bg-warning-soft text-warning-foreground',
  muted: 'border-border bg-muted/40 text-muted-foreground',
}

type FeedbackTone = keyof typeof feedbackTones

function FeedbackCard({
  tone,
  title,
  children,
}: {
  tone: FeedbackTone
  title: string
  children: ReactNode
}) {
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'danger'
        ? Ban
        : tone === 'warning'
          ? PlusCircle
          : CircleAlert
  return (
    <div
      role="status"
      className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${feedbackTones[tone]}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="font-semibold">{title}</p>
        <p className="opacity-90">{children}</p>
      </div>
    </div>
  )
}

function inUseMessage(exact: Media): {
  tone: FeedbackTone
  title: string
  text: string
} {
  const status = mediaStatusLabels[exact.status] ?? exact.status
  return {
    tone: 'danger',
    title: 'Folio en uso',
    text: `Ya existe un medio de este tipo con ese folio en estado ${status}.`,
  }
}

type FeedbackMessage = {
  tone: FeedbackTone
  title: string
  text: string
}

function newFolioMessage(
  mode: 'create' | 'edit' | 'assign',
  typeName: string,
  canCreate: boolean,
): FeedbackMessage | null {
  if (mode === 'edit') return null
  if (mode === 'create') {
    return {
      tone: 'success',
      title: 'Folio nuevo',
      text: 'Este folio está disponible y puede crearse.',
    }
  }
  return {
    tone: 'warning',
    title: 'Nuevo registro',
    text: canCreate
      ? `El folio no existe en este tipo. Se creará como ${typeName} y se asignará.`
      : 'El folio no existe en este tipo.',
  }
}

function assignExistingMessage(exact: Media): FeedbackMessage {
  if (exact.status === 'available') {
    return {
      tone: 'success',
      title: 'Medio disponible',
      text: `${exact.mediaTypeName} listo para asignarse.`,
    }
  }
  if (exact.status === 'assigned' || exact.status === 'delivered') {
    const owner = exact.assignedPersonName
      ? ` Asignado a ${exact.assignedPersonName}.`
      : ''
    return {
      tone: 'danger',
      title: 'Folio ocupado',
      text: `${exact.mediaTypeName}.${owner}`,
    }
  }
  return {
    tone: 'muted',
    title: 'No disponible',
    text: `Estado: ${mediaStatusLabels[exact.status] ?? exact.status}.`,
  }
}

function lookupMessage(
  mode: 'create' | 'edit' | 'assign',
  exact: Media | null,
  typeName: string,
  canCreate: boolean,
): FeedbackMessage | null {
  if (!exact) return newFolioMessage(mode, typeName, canCreate)
  return mode === 'assign' ? assignExistingMessage(exact) : inUseMessage(exact)
}

export function FolioFeedback({
  mode,
  search,
  loading,
  checked,
  exact,
  typeName,
  canCreate,
}: {
  mode: 'create' | 'edit' | 'assign'
  search: string
  loading: boolean
  checked: boolean
  exact: Media | null
  typeName: string
  canCreate: boolean
}) {
  if (!search.trim()) return null
  if (loading) {
    return (
      <p className="text-xs text-muted-foreground" role="status">
        Buscando folio…
      </p>
    )
  }
  if (!checked) return null
  const message = lookupMessage(mode, exact, typeName, canCreate)
  if (!message) return null
  return (
    <FeedbackCard tone={message.tone} title={message.title}>
      {message.text}
    </FeedbackCard>
  )
}
