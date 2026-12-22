import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FileField } from '@/components/shared/file-field'
import { ButtonGrid } from '@/components/shared/button-grid'
import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import { Button } from '@/components/ui/button'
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
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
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

function ResponsivaFooter({
  error,
  disabled,
  pending,
  submitLabel,
  pendingLabel,
  onCancel,
  onSubmit,
}: {
  error: unknown
  disabled: boolean
  pending: boolean
  submitLabel: string
  pendingLabel: string
  onCancel: () => void
  onSubmit: () => void
}) {
  return (
    <>
      {error ? <ErrorAlert error={error} /> : null}
      <ButtonGrid columns={2} className="lg:justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onCancel}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={disabled || pending}
          onClick={onSubmit}
        >
          {pending ? pendingLabel : submitLabel}
        </Button>
      </ButtonGrid>
    </>
  )
}

export function GeneratedResponsivaForm({
  assignmentId,
  onDone,
}: {
  assignmentId: string
  onDone: () => void
}) {
  const form = useGeneratedResponsiva(assignmentId, onDone)
  return (
    <div className="flex flex-col gap-4">
      <FormSection title="Datos de la responsiva">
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
      </FormSection>
      <FormSection title="Firma">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Firma capturada</p>
          <SignaturePad onChange={form.setSignature} />
        </div>
      </FormSection>
      {form.loadError ? <ErrorAlert error={form.loadError} /> : null}
      <ResponsivaFooter
        error={form.mutation.error}
        disabled={!form.templateId || !form.signature}
        pending={form.mutation.isPending}
        submitLabel="Firmar y entregar"
        pendingLabel="Generando…"
        onCancel={onDone}
        onSubmit={() => form.mutation.mutate()}
      />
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      await queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success('Responsiva adjuntada y medio entregado')
      onDone()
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
  onDone,
}: {
  assignmentId: string
  onDone: () => void
}) {
  const form = useUploadedResponsiva(assignmentId, onDone)
  return (
    <div className="flex flex-col gap-4">
      <FileField
        id="responsiva-file"
        label="PDF firmado"
        accept="application/pdf"
        value={form.file}
        onChange={form.onFile}
        hint="Máximo sugerido 700 KB por el límite del cuerpo."
      />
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
