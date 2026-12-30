import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { FileField } from '@/components/shared/file-field'
import { Button } from '@/components/ui/button'
import {
  createUploadedResponsiva,
  type ResponsivaResult,
} from '@/features/documents'
import { ResponsivaFooter } from './responsiva-footer'
import { ResponsivaOptionsBar } from './responsiva-options-bar'

function readPdfFile(
  file: File,
  onLoaded: (name: string, base64: string) => void,
) {
  const reader = new FileReader()
  reader.onload = () => {
    const result = String(reader.result)
    onLoaded(file.name, result.split(',')[1] ?? '')
  }
  reader.readAsDataURL(file)
}

function useUploadedResponsiva(
  assignmentId: string,
  onSigned: (document: ResponsivaResult) => void,
) {
  const queryClient = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [contentBase64, setContentBase64] = useState('')
  const mutation = useMutation({
    mutationFn: () => {
      if (!file) throw new Error('Selecciona un archivo PDF')
      return createUploadedResponsiva(assignmentId, {
        fileName: file.name,
        contentBase64,
      })
    },
    onSuccess: async (signed) => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      await queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success('Responsiva adjuntada y medio entregado')
      onSigned(signed)
    },
  })
  const onFile = (next: File | null) => {
    setFile(next)
    if (!next) {
      setContentBase64('')
      return
    }
    readPdfFile(next, (_name, base64) => setContentBase64(base64))
  }
  return { file, contentBase64, onFile, mutation }
}

export function UploadedResponsivaForm({
  assignmentId,
  mode,
  onModeChange,
  onDone,
  onSigned,
}: {
  assignmentId: string
  mode: 'generated' | 'uploaded'
  onModeChange: (mode: 'generated' | 'uploaded') => void
  onDone: () => void
  onSigned: (document: ResponsivaResult) => void
}) {
  const form = useUploadedResponsiva(assignmentId, onSigned)
  const [optionsOpen, setOptionsOpen] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <ResponsivaOptionsBar
        summary="Adjuntar PDF firmado"
        optionsOpen={optionsOpen}
        onToggle={() => setOptionsOpen((value) => !value)}
      />
      {optionsOpen ? (
        <div
          id="responsiva-options"
          className="flex flex-col gap-4 rounded-xl border bg-card p-4"
        >
          <ResponsivaModeSwitch mode={mode} onChange={onModeChange} />
          <p className="text-xs text-muted-foreground">
            Adjunta el PDF firmado físicamente; al confirmar se guarda como
            documento inmutable y el medio queda entregado.
          </p>
        </div>
      ) : null}
      <div className="flex min-h-[320px] flex-col justify-center rounded-xl border bg-card p-4">
        <FileField
          id="responsiva-file"
          label="PDF firmado"
          accept="application/pdf"
          value={form.file}
          onChange={form.onFile}
          hint="Máximo sugerido 700 KB por el límite del cuerpo."
        />
      </div>
      <ResponsivaFooter
        error={form.mutation.error}
        disabled={!form.contentBase64}
        pending={form.mutation.isPending}
        submitLabel="Adjuntar y entregar"
        pendingLabel="Subiendo…"
        onCancel={onDone}
        onSubmit={() => form.mutation.mutate()}
      />
    </div>
  )
}

export function ResponsivaModeSwitch({
  mode,
  onChange,
}: {
  mode: 'generated' | 'uploaded'
  onChange: (mode: 'generated' | 'uploaded') => void
}) {
  return (
    <div className="flex gap-2">
      <Button
        type="button"
        variant={mode === 'generated' ? 'default' : 'outline'}
        className="min-h-11 flex-1"
        onClick={() => onChange('generated')}
      >
        Generar con firma
      </Button>
      <Button
        type="button"
        variant={mode === 'uploaded' ? 'default' : 'outline'}
        className="min-h-11 flex-1"
        onClick={() => onChange('uploaded')}
      >
        Adjuntar PDF firmado
      </Button>
    </div>
  )
}
