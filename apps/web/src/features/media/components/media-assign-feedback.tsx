import { Ban, CheckCircle2, CircleAlert, PlusCircle } from 'lucide-react'
import type { ReactNode } from 'react'

import { mediaStatusLabels } from '../domain/labels'
import type { Media } from '../schemas'

const feedbackTones = {
  success: 'border-success/30 bg-success/10 text-success',
  danger: 'border-destructive/30 bg-destructive/10 text-destructive',
  warning: 'border-warning/30 bg-warning/15 text-warning-foreground',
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

function lookupMessage(
  exact: Media | null,
  typeId: string,
  typeName: string,
  canCreate: boolean,
): { tone: FeedbackTone; title: string; text: string } {
  if (!exact) {
    return {
      tone: 'warning',
      title: 'Nuevo registro',
      text: canCreate
        ? `El folio no existe. Se creará como ${typeName} y se asignará.`
        : 'El folio no existe. Selecciona un tipo para crearlo.',
    }
  }
  if (exact.status === 'available') {
    if (typeId && exact.mediaTypeId !== typeId) {
      return {
        tone: 'warning',
        title: 'Folio de otro tipo',
        text: `Ya existe como ${exact.mediaTypeName}.`,
      }
    }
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

export function LookupFeedback({
  search,
  loading,
  exact,
  typeId,
  typeName,
  canCreate,
}: {
  search: string
  loading: boolean
  exact: Media | null
  typeId: string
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
  const message = lookupMessage(exact, typeId, typeName, canCreate)
  return (
    <FeedbackCard tone={message.tone} title={message.title}>
      {message.text}
    </FeedbackCard>
  )
}
