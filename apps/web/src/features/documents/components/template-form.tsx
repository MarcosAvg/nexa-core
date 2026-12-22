import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  useForm,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { FormField } from '@/components/shared/form-field'
import { Modal } from '@/components/shared/modal'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { documentKeys } from '@/lib/query-keys'
import { createTemplate, updateTemplate } from '../api/documents-api'
import type { Template } from '../schemas'

const templateFormSchema = z.object({
  name: z.string().trim().min(1, 'Ingresa el nombre').max(160),
  content: z.string().trim().min(1, 'Ingresa el contenido').max(20_000),
  isActive: z.boolean(),
})

type TemplateFormValues = z.infer<typeof templateFormSchema>

function initialValues(item: Template | null): TemplateFormValues {
  return {
    name: item?.name ?? '',
    content: item?.content ?? '',
    isActive: item?.isActive ?? true,
  }
}

function formTitle(item: Template | null): string {
  return item ? 'Editar plantilla' : 'Nueva plantilla'
}

function saveTemplate(item: Template | null, values: TemplateFormValues) {
  return item
    ? updateTemplate(item.id, values)
    : createTemplate({ name: values.name, content: values.content })
}

function TemplateFields({
  register,
  errors,
  editing,
}: {
  register: UseFormRegister<TemplateFormValues>
  errors: FieldErrors<TemplateFormValues>
  editing: boolean
}) {
  return (
    <FormSection
      title="Contenido de la plantilla"
      description="Texto legal versionado que se congela en cada responsiva."
    >
      <FormField
        id="template-name"
        label="Nombre"
        error={errors.name?.message}
        {...register('name')}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor="template-content" className="text-sm font-medium">
          Contenido legal
        </label>
        <Textarea
          id="template-content"
          rows={8}
          aria-invalid={Boolean(errors.content)}
          {...register('content')}
        />
        {errors.content ? (
          <p className="text-xs text-destructive">{errors.content.message}</p>
        ) : null}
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

export function TemplateForm({
  item,
  onClose,
}: {
  item: Template | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TemplateFormValues>({
    resolver: zodResolver(templateFormSchema),
    defaultValues: initialValues(item),
  })
  const mutation = useMutation({
    mutationFn: (values: TemplateFormValues) => saveTemplate(item, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: documentKeys.templates })
      toast.success(item ? 'Plantilla actualizada' : 'Plantilla creada')
      onClose()
    },
  })
  return (
    <Modal open onClose={onClose} title={formTitle(item)}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <TemplateFields
          register={register}
          errors={errors}
          editing={Boolean(item)}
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
