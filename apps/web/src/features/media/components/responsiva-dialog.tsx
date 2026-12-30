import { useState } from 'react'

import { Modal } from '@/components/shared/modal'
import type { ResponsivaResult } from '@/features/documents'
import { GeneratedResponsivaForm } from './responsiva-generated-form'
import { UploadedResponsivaForm } from './responsiva-forms'
import { ResponsivaSignedResult } from './responsiva-signed-result'

type DialogMode = 'generated' | 'uploaded'

function dialogCopy(result: ResponsivaResult | null) {
  if (!result) {
    return { title: 'Registrar responsiva', description: undefined }
  }
  return {
    title:
      result.kind === 'generated' ? 'Responsiva firmada' : 'Responsiva adjunta',
    description:
      'El medio quedó entregado y la responsiva se guardó como documento inmutable.',
  }
}

function DialogBody({
  result,
  assignmentId,
  mediaTypeId,
  mode,
  onModeChange,
  onDone,
  onSigned,
}: {
  result: ResponsivaResult | null
  assignmentId: string | null
  mediaTypeId?: string | null
  mode: DialogMode
  onModeChange: (mode: DialogMode) => void
  onDone: () => void
  onSigned: (document: ResponsivaResult) => void
}) {
  if (result) {
    return <ResponsivaSignedResult document={result} onClose={onDone} />
  }
  if (!assignmentId) return null
  if (mode === 'uploaded') {
    return (
      <UploadedResponsivaForm
        assignmentId={assignmentId}
        mode={mode}
        onModeChange={onModeChange}
        onDone={onDone}
        onSigned={onSigned}
      />
    )
  }
  return (
    <GeneratedResponsivaForm
      assignmentId={assignmentId}
      mediaTypeId={mediaTypeId}
      mode={mode}
      onModeChange={onModeChange}
      onDone={onDone}
      onSigned={onSigned}
    />
  )
}

export function ResponsivaDialog({
  open,
  assignmentId,
  mediaTypeId,
  onClose,
}: {
  open: boolean
  assignmentId: string | null
  mediaTypeId?: string | null
  onClose: () => void
}) {
  const [mode, setMode] = useState<DialogMode>('generated')
  const [result, setResult] = useState<ResponsivaResult | null>(null)
  const close = () => {
    setResult(null)
    setMode('generated')
    onClose()
  }
  const copy = dialogCopy(result)
  return (
    <Modal
      open={open}
      onClose={close}
      title={copy.title}
      description={copy.description}
      fullScreenOnMobile
      className="max-h-[92svh] max-w-4xl"
    >
      <DialogBody
        result={result}
        assignmentId={assignmentId}
        mediaTypeId={mediaTypeId}
        mode={mode}
        onModeChange={setMode}
        onDone={close}
        onSigned={setResult}
      />
    </Modal>
  )
}
