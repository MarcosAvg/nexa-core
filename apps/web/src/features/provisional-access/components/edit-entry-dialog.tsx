import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { FormActions } from '@/components/shared/form-actions'
import { Modal } from '@/components/shared/modal'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

import { updateProvisionalEntry } from '../api/provisional-access-api'
import type { ProvisionalEntry, ProvisionalOptions } from '../schemas'

function EditEntryFields({
  reasons,
  reasonId,
  setReasonId,
  comments,
  setComments,
}: {
  reasons: ProvisionalOptions['reasons']
  reasonId: string
  setReasonId: (value: string) => void
  comments: string
  setComments: (value: string) => void
}) {
  return (
    <>
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="edit-reason" className="font-medium">
          Motivo
        </label>
        <Select
          id="edit-reason"
          className="min-h-11"
          value={reasonId}
          onChange={(event) => setReasonId(event.target.value)}
        >
          {reasons.map((reason) => (
            <option key={reason.id} value={reason.id}>
              {reason.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="edit-comments" className="font-medium">
          Comentarios
        </label>
        <Textarea
          id="edit-comments"
          maxLength={1000}
          value={comments}
          onChange={(event) => setComments(event.target.value)}
        />
      </div>
    </>
  )
}

function reasonOptions(
  entry: ProvisionalEntry,
  options: ProvisionalOptions,
): ProvisionalOptions['reasons'] {
  if (options.reasons.some((reason) => reason.id === entry.reasonId)) {
    return options.reasons
  }
  return [
    { id: entry.reasonId, name: entry.reasonName, sortOrder: null },
    ...options.reasons,
  ]
}

export function EditEntryDialog({
  entry,
  options,
  onClose,
}: {
  entry: ProvisionalEntry
  options: ProvisionalOptions
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [reasonId, setReasonId] = useState(entry.reasonId)
  const [comments, setComments] = useState(entry.comments ?? '')
  const mutation = useMutation({
    mutationFn: () =>
      updateProvisionalEntry(entry.id, {
        reasonId,
        comments: comments.trim() || null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['provisional-access'] })
      toast.success('Registro actualizado')
      onClose()
    },
  })
  return (
    <Modal
      open
      onClose={onClose}
      title="Corregir registro"
      description={`${entry.personName} · ${entry.buildingName}`}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          mutation.mutate()
        }}
      >
        <EditEntryFields
          reasons={reasonOptions(entry, options)}
          reasonId={reasonId}
          setReasonId={setReasonId}
          comments={comments}
          setComments={setComments}
        />
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}
