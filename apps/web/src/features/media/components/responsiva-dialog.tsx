import { useState } from 'react'

import { Modal } from '@/components/shared/modal'
import {
  GeneratedResponsivaForm,
  ResponsivaModeSwitch,
  UploadedResponsivaForm,
} from './responsiva-forms'

export function ResponsivaDialog({
  open,
  assignmentId,
  onClose,
}: {
  open: boolean
  assignmentId: string | null
  onClose: () => void
}) {
  const [mode, setMode] = useState<'generated' | 'uploaded'>('generated')
  return (
    <Modal open={open} onClose={onClose} title="Registrar responsiva">
      <div className="flex flex-col gap-4">
        <ResponsivaModeSwitch mode={mode} onChange={setMode} />
        {assignmentId && mode === 'generated' ? (
          <GeneratedResponsivaForm
            assignmentId={assignmentId}
            onDone={onClose}
          />
        ) : null}
        {assignmentId && mode === 'uploaded' ? (
          <UploadedResponsivaForm
            assignmentId={assignmentId}
            onDone={onClose}
          />
        ) : null}
      </div>
    </Modal>
  )
}
