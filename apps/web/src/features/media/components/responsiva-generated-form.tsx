import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormField } from '@/components/shared/form-field'
import { Button } from '@/components/ui/button'
import {
  createGeneratedResponsiva,
  createResponsivaPreview,
  fetchTemplates,
  isReservedPlaceholder,
  templatePlaceholderKeys,
  type ResponsivaResult,
} from '@/features/documents'
import { documentKeys } from '@/lib/query-keys'
import { ResponsivaFooter } from './responsiva-footer'
import { ResponsivaModeSwitch } from './responsiva-forms'
import { ResponsivaOptionsBar } from './responsiva-options-bar'
import { ResponsivaPreview } from './responsiva-preview'
import { ResponsivaTemplatePicker } from './responsiva-template-picker'
import { SignatureDialog } from './signature-dialog'

function TemplateValueFields({
  placeholders,
  values,
  onChange,
}: {
  placeholders: string[]
  values: Record<string, string>
  onChange: (values: Record<string, string>) => void
}) {
  if (placeholders.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Los nombres, folio, fecha, organización y demás datos se llenan
        automáticamente.
      </p>
    )
  }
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

function useResponsivaPreview(
  assignmentId: string,
  selectedTemplateId: string,
) {
  const [preview, setPreview] = useState<{
    templateId: string
    url: string
  } | null>(null)
  const urlRef = useRef<string | null>(null)
  const mutation = useMutation({
    mutationFn: (vars: {
      templateId: string
      content: Record<string, string>
    }) => createResponsivaPreview(assignmentId, vars),
    onSuccess: (blob, vars) => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      const url = URL.createObjectURL(blob)
      urlRef.current = url
      setPreview({ templateId: vars.templateId, url })
    },
  })
  const { mutate } = mutation
  useEffect(() => {
    if (!selectedTemplateId) return
    mutate({ templateId: selectedTemplateId, content: {} })
  }, [mutate, selectedTemplateId])
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    },
    [],
  )
  return {
    url: preview?.templateId === selectedTemplateId ? preview.url : null,
    error: mutation.error,
    pending: mutation.isPending,
    refresh: (content: Record<string, string>) => {
      if (selectedTemplateId)
        mutate({ templateId: selectedTemplateId, content })
    },
  }
}

function useGeneratedResponsiva(
  assignmentId: string,
  mediaTypeId: string | null | undefined,
  onSigned: (document: ResponsivaResult) => void,
) {
  const queryClient = useQueryClient()
  const [templateId, setTemplateId] = useState<string | null>(null)
  const [content, setContent] = useState<Record<string, string>>({})
  const templatesQuery = useQuery({
    queryKey: documentKeys.templates,
    queryFn: fetchTemplates,
  })
  const templates = (templatesQuery.data ?? []).filter((item) => item.isActive)
  const defaultTemplate = mediaTypeId
    ? templates.find((item) => item.mediaTypeId === mediaTypeId)
    : undefined
  const selectedTemplateId = templateId ?? defaultTemplate?.id ?? ''
  const template = templates.find((item) => item.id === selectedTemplateId)
  const placeholders = template
    ? templatePlaceholderKeys(template.content).filter(
        (key) => !isReservedPlaceholder(key),
      )
    : []
  const preview = useResponsivaPreview(assignmentId, selectedTemplateId)
  const mutation = useMutation({
    mutationFn: (signaturePngBase64: string) =>
      createGeneratedResponsiva(assignmentId, {
        templateId: selectedTemplateId,
        content,
        signaturePngBase64,
      }),
    onSuccess: async (signed) => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      await queryClient.invalidateQueries({ queryKey: ['documents'] })
      toast.success('Responsiva generada y medio entregado')
      onSigned(signed)
    },
  })
  const changeTemplate = (nextId: string) => {
    setTemplateId(nextId)
    setContent({})
  }
  return {
    templates,
    template,
    selectedTemplateId,
    changeTemplate,
    content,
    setContent,
    placeholders,
    preview,
    mutation,
    loadError: templatesQuery.error,
  }
}

function GeneratedOptionsPanel({
  form,
  mode,
  onModeChange,
}: {
  form: ReturnType<typeof useGeneratedResponsiva>
  mode: 'generated' | 'uploaded'
  onModeChange: (mode: 'generated' | 'uploaded') => void
}) {
  return (
    <div
      id="responsiva-options"
      className="flex flex-col gap-4 rounded-xl border bg-card p-4"
    >
      <ResponsivaModeSwitch mode={mode} onChange={onModeChange} />
      <ResponsivaTemplatePicker
        templates={form.templates}
        value={form.selectedTemplateId}
        onChange={form.changeTemplate}
      />
      <TemplateValueFields
        placeholders={form.placeholders}
        values={form.content}
        onChange={form.setContent}
      />
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={!form.selectedTemplateId || form.preview.pending}
          onClick={() => form.preview.refresh(form.content)}
        >
          <RefreshCw aria-hidden="true" />
          {form.preview.pending ? 'Actualizando…' : 'Actualizar vista previa'}
        </Button>
      </div>
    </div>
  )
}

function GeneratedActions({
  form,
  onDone,
}: {
  form: ReturnType<typeof useGeneratedResponsiva>
  onDone: () => void
}) {
  const [signing, setSigning] = useState(false)
  const closeSignature = () => {
    form.mutation.reset()
    setSigning(false)
  }
  return (
    <>
      <ResponsivaFooter
        error={undefined}
        disabled={!form.selectedTemplateId}
        pending={form.mutation.isPending}
        submitLabel="Firmar y entregar"
        pendingLabel="Firmando…"
        onCancel={onDone}
        onSubmit={() => setSigning(true)}
      />
      {signing ? (
        <SignatureDialog
          open
          pending={form.mutation.isPending}
          error={form.mutation.error}
          onConfirm={(signature) => form.mutation.mutate(signature)}
          onClose={closeSignature}
        />
      ) : null}
    </>
  )
}

export function GeneratedResponsivaForm({
  assignmentId,
  mediaTypeId,
  mode,
  onModeChange,
  onDone,
  onSigned,
}: {
  assignmentId: string
  mediaTypeId?: string | null
  mode: 'generated' | 'uploaded'
  onModeChange: (mode: 'generated' | 'uploaded') => void
  onDone: () => void
  onSigned: (document: ResponsivaResult) => void
}) {
  const form = useGeneratedResponsiva(assignmentId, mediaTypeId, onSigned)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const manualHint =
    form.placeholders.length > 0 ? ' · requiere capturar datos' : ''
  const summary = form.template
    ? `Plantilla: ${form.template.name} · v${form.template.version}${manualHint}`
    : 'Sin plantilla seleccionada'
  return (
    <div className="flex flex-col gap-4">
      <ResponsivaOptionsBar
        summary={summary}
        optionsOpen={optionsOpen}
        onToggle={() => setOptionsOpen((value) => !value)}
      />
      {optionsOpen ? (
        <GeneratedOptionsPanel
          form={form}
          mode={mode}
          onModeChange={onModeChange}
        />
      ) : null}
      {form.loadError ? <ErrorAlert error={form.loadError} /> : null}
      <ResponsivaPreview
        url={form.preview.url}
        error={form.preview.error}
        pending={form.preview.pending}
      />
      <GeneratedActions form={form} onDone={onDone} />
    </div>
  )
}
