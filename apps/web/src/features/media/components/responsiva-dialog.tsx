import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormField } from '@/components/shared/form-field'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import {
  createGeneratedResponsiva,
  createUploadedResponsiva,
  fetchTemplates,
} from '@/features/documents'
import { documentKeys } from '@/lib/query-keys'
import { SignaturePad } from './signature-pad'

function templatePlaceholders(content: string): string[] {
  const found = new Set<string>()
  for (const match of content.matchAll(/\{([a-zA-Z0-9_]+)\}/g)) {
    if (match[1]) found.add(match[1])
  }
  return [...found]
}

function TemplateValueFields({
  placeholders,
  values,
  onChange,
}: {
  placeholders: string[]
  values: Record<string, string>
  onChange: (values: Record<string, string>) => void
}) {
  if (placeholders.length === 0) return null
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {placeholders.map((key) => (
        <FormField
          key={key}
          id={`tpl-${key}`}
          label={key}
          value={values[key] ?? ''}
          onChange={(event) =>
            onChange({ ...values, [key]: event.target.value })
          }
        />
      ))}
    </div>
  )
}

function useGeneratedResponsiva(assignmentId: string, onDone: () => void) {
  const queryClient = useQueryClient()
  const [templateId, setTemplateId] = useState('')
  const [content, setContent] = useState<Record<string, string>>({})
  const [signature, setSignature] = useState<string | null>(null)
  const templatesQuery = useQuery({
    queryKey: documentKeys.templates,
    queryFn: fetchTemplates,
  })
  const templates = (templatesQuery.data ?? []).filter((item) => item.isActive)
  const template = templates.find((item) => item.id === templateId)
  const placeholders = template ? templatePlaceholders(template.content) : []
  const mutation = useMutation({
    mutationFn: () =>
      createGeneratedResponsiva(assignmentId, {
        templateId,
        content,
        signaturePngBase64: signature ?? '',
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success('Responsiva generada y medio entregado')
      onDone()
    },
  })
  return {
    templates,
    templateId,
    setTemplateId,
    content,
    setContent,
    signature,
    setSignature,
    placeholders,
    mutation,
    loadError: templatesQuery.error,
  }
}

function GeneratedResponsivaForm({
  assignmentId,
  onDone,
}: {
  assignmentId: string
  onDone: () => void
}) {
  const form = useGeneratedResponsiva(assignmentId, onDone)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="responsiva-template" className="text-sm font-medium">
          Plantilla
        </label>
        <Select
          id="responsiva-template"
          value={form.templateId}
          onChange={(event) => {
            form.setTemplateId(event.target.value)
            form.setContent({})
          }}
        >
          <option value="">Selecciona una plantilla</option>
          {form.templates.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} · v{item.version}
            </option>
          ))}
        </Select>
      </div>
      <TemplateValueFields
        placeholders={form.placeholders}
        values={form.content}
        onChange={form.setContent}
      />
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Firma capturada</p>
        <SignaturePad onChange={form.setSignature} />
      </div>
      {form.loadError ? <ErrorAlert error={form.loadError} /> : null}
      {form.mutation.error ? <ErrorAlert error={form.mutation.error} /> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button
          type="button"
          disabled={
            !form.templateId || !form.signature || form.mutation.isPending
          }
          onClick={() => form.mutation.mutate()}
        >
          {form.mutation.isPending ? 'Generando…' : 'Firmar y entregar'}
        </Button>
      </div>
    </div>
  )
}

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

function useUploadedResponsiva(assignmentId: string, onDone: () => void) {
  const queryClient = useQueryClient()
  const [fileName, setFileName] = useState('')
  const [contentBase64, setContentBase64] = useState('')
  const mutation = useMutation({
    mutationFn: () =>
      createUploadedResponsiva(assignmentId, { fileName, contentBase64 }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success('Responsiva adjuntada y medio entregado')
      onDone()
    },
  })
  const onFile = (file: File | undefined) => {
    if (!file) return
    readPdfFile(file, (name, base64) => {
      setFileName(name)
      setContentBase64(base64)
    })
  }
  return { fileName, contentBase64, onFile, mutation }
}

function UploadedResponsivaForm({
  assignmentId,
  onDone,
}: {
  assignmentId: string
  onDone: () => void
}) {
  const form = useUploadedResponsiva(assignmentId, onDone)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="responsiva-file" className="text-sm font-medium">
          PDF firmado (máximo sugerido 700 KB por el límite del cuerpo)
        </label>
        <Input
          id="responsiva-file"
          type="file"
          accept="application/pdf"
          onChange={(event) => form.onFile(event.target.files?.[0])}
        />
        {form.fileName ? (
          <p className="text-xs text-muted-foreground">{form.fileName}</p>
        ) : null}
      </div>
      {form.mutation.error ? <ErrorAlert error={form.mutation.error} /> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button
          type="button"
          disabled={!form.contentBase64 || form.mutation.isPending}
          onClick={() => form.mutation.mutate()}
        >
          {form.mutation.isPending ? 'Subiendo…' : 'Adjuntar y entregar'}
        </Button>
      </div>
    </div>
  )
}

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
        <div className="flex gap-2">
          <Button
            type="button"
            variant={mode === 'generated' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setMode('generated')}
          >
            Generar con firma
          </Button>
          <Button
            type="button"
            variant={mode === 'uploaded' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setMode('uploaded')}
          >
            Adjuntar PDF firmado
          </Button>
        </div>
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
