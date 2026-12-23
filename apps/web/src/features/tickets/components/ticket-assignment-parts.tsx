import type { UseFormRegister } from 'react-hook-form'

import { MediaTypeLabel } from '@/components/shared/media-type-label'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { TicketDetail, TicketOptions } from '../schemas'

export type AssignmentMediaType = TicketOptions['mediaTypes'][number]
export type AssignmentMedia = TicketOptions['media'][number]

export type AssignmentFormValues = {
  mode: 'existing' | 'new'
  mediaId: string
  identifier: string
  note: string
}

export function AssignmentHeader({
  ticket,
  mediaType,
}: {
  ticket: TicketDetail
  mediaType: AssignmentMediaType
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/40 p-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground">Persona objetivo</span>
        <span className="font-semibold">{ticket.targetName ?? 'Persona'}</span>
      </div>
      <div className="flex flex-col items-start gap-1 sm:items-end">
        <span className="text-xs text-muted-foreground">Tipo solicitado</span>
        <MediaTypeLabel
          name={mediaType.name}
          color={mediaType.color}
          variant="badge"
        />
      </div>
    </div>
  )
}

export function ModeButton({
  selected,
  label,
  onClick,
}: {
  selected: boolean
  label: string
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant={selected ? 'default' : 'outline'}
      aria-pressed={selected}
      className="min-h-11 whitespace-normal"
      onClick={onClick}
    >
      {label}
    </Button>
  )
}

export function ExistingMediaField({
  register,
  media,
  error,
}: {
  register: UseFormRegister<AssignmentFormValues>
  media: AssignmentMedia[]
  error?: string
}) {
  if (media.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No hay medios disponibles de este tipo. Crea uno nuevo con su folio.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="assignment-media" className="text-sm font-medium">
        Medio disponible
      </label>
      <Select id="assignment-media" {...register('mediaId')}>
        <option value="">Selecciona un medio</option>
        {media.map((item) => (
          <option key={item.id} value={item.id}>
            {item.identifier ?? 'Sin folio'} · {item.mediaTypeName}
          </option>
        ))}
      </Select>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

export function NewMediaField({
  register,
  requiresIdentifier,
  error,
}: {
  register: UseFormRegister<AssignmentFormValues>
  requiresIdentifier: boolean
  error?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="assignment-identifier" className="text-sm font-medium">
        Folio o identificador
        {requiresIdentifier ? null : ' (opcional)'}
      </label>
      <Input
        id="assignment-identifier"
        maxLength={200}
        {...register('identifier')}
      />
      <p className="text-xs text-muted-foreground">
        Se creará un medio nuevo en el inventario y se asignará a la persona.
      </p>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

export function AssignmentNoteField({
  register,
}: {
  register: UseFormRegister<AssignmentFormValues>
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="assignment-note" className="text-sm font-medium">
        Nota de resolución (opcional)
      </label>
      <Textarea id="assignment-note" maxLength={1000} {...register('note')} />
    </div>
  )
}
