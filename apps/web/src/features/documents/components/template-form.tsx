import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  useForm,
  useWatch,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from 'react-hook-form'
import { toast } from 'sonner'

import { FormActions } from '@/components/shared/form-actions'
import { FormField } from '@/components/shared/form-field'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Checkbox } from '@/components/ui/checkbox'
import { Select } from '@/components/ui/select'
import { documentKeys } from '@/lib/query-keys'
import { sampleParagraph } from '../domain/placeholders'
import type { Template } from '../schemas'
import {
  formTitle,
  initialValues,
  saveTemplate,
  templateFormSchema,
  type TemplateFormValues,
} from './template-form-model'
import { TemplateBackgroundSection } from './template-background-field'
import { TemplateParagraphEditor } from './template-paragraph-editor'

type MediaTypeOption = { id: string; name: string }

function TemplateBasicFields({
  register,
  errors,
  editing,
  mediaTypes,
}: {
  register: UseFormRegister<TemplateFormValues>
  errors: FieldErrors<TemplateFormValues>
  editing: boolean
  mediaTypes: MediaTypeOption[]
}) {
  return (
    <FormSection
      title="Datos de la plantilla"
      description="Los datos entre llaves se llenan automáticamente al generar la responsiva."
    >
      <FormField
        id="template-name"
        label="Nombre"
        error={errors.name?.message}
        {...register('name')}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor="template-media-type" className="text-sm font-medium">
          Tipo de medio
        </label>
        <Select id="template-media-type" {...register('mediaTypeId')}>
          <option value="">Genérica (sin tipo de medio)</option>
          {mediaTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </Select>
      </div>
      {editing ? (
        <div className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox id="template-active" {...register('isActive')} />
          <label htmlFor="template-active">Plantilla activa</label>
        </div>
      ) : null}
    </FormSection>
  )
}

function TemplatePreview({
  paragraphs,
}: {
  paragraphs: TemplateFormValues['paragraphs']
}) {
  const samples = paragraphs
    .map((item) => item.text.trim())
    .filter(Boolean)
    .map(sampleParagraph)
  if (samples.length === 0) return null
  return (
    <FormSection title="Vista previa con datos de ejemplo">
      <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4 text-sm leading-relaxed">
        {samples.map((text, index) => (
          <p key={index}>{text}</p>
        ))}
      </div>
    </FormSection>
  )
}

function TemplateContentSection({
  paragraphs,
  setValue,
  activeIndex,
  setActiveIndex,
  register,
  error,
}: {
  paragraphs: TemplateFormValues['paragraphs']
  setValue: UseFormSetValue<TemplateFormValues>
  activeIndex: number
  setActiveIndex: (index: number) => void
  register: UseFormRegister<TemplateFormValues>
  error: string | undefined
}) {
  return (
    <FormSection
      title="Contenido de la responsiva"
      description="Al guardar cambios se crea una nueva versión; las responsivas ya generadas no se modifican."
    >
      <TemplateParagraphEditor
        paragraphs={paragraphs}
        setValue={setValue}
        activeIndex={activeIndex}
        setActiveIndex={setActiveIndex}
        register={register}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </FormSection>
  )
}

function useSaveTemplate(item: Template | null, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: TemplateFormValues) => saveTemplate(item, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: documentKeys.templates })
      toast.success(item ? 'Plantilla actualizada' : 'Plantilla creada')
      onClose()
    },
  })
}

function useTemplateForm(item: Template | null, onClose: () => void) {
  const [activeIndex, setActiveIndex] = useState(0)
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<TemplateFormValues>({
    resolver: zodResolver(templateFormSchema),
    defaultValues: initialValues(item),
  })
  const paragraphs =
    useWatch({ control, name: 'paragraphs' }) ?? initialValues(item).paragraphs
  const mutation = useSaveTemplate(item, onClose)
  const paragraphError =
    typeof errors.paragraphs?.message === 'string'
      ? errors.paragraphs.message
      : undefined
  return {
    activeIndex,
    setActiveIndex,
    register,
    handleSubmit,
    setValue,
    errors,
    paragraphs,
    mutation,
    paragraphError,
  }
}

export function TemplateForm({
  item,
  mediaTypes,
  onClose,
}: {
  item: Template | null
  mediaTypes: MediaTypeOption[]
  onClose: () => void
}) {
  const {
    activeIndex,
    setActiveIndex,
    register,
    handleSubmit,
    setValue,
    errors,
    paragraphs,
    mutation,
    paragraphError,
  } = useTemplateForm(item, onClose)
  return (
    <Modal
      open
      onClose={onClose}
      title={formTitle(item)}
      description="Define el texto de la responsiva; los datos entre llaves se completan al generar el documento."
      className="max-w-3xl"
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <TemplateBasicFields
          register={register}
          errors={errors}
          editing={Boolean(item)}
          mediaTypes={mediaTypes}
        />
        <TemplateContentSection
          paragraphs={paragraphs}
          setValue={setValue}
          activeIndex={activeIndex}
          setActiveIndex={setActiveIndex}
          register={register}
          error={paragraphError}
        />
        <TemplatePreview paragraphs={paragraphs} />
        {item ? <TemplateBackgroundSection item={item} /> : null}
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}
