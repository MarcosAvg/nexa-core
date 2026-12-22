import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import {
  useForm,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions } from '@/components/shared/form-actions'
import { FormField } from '@/components/shared/form-field'
import { Modal } from '@/components/shared/modal'
import { Checkbox } from '@/components/ui/checkbox'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type {
  CatalogFormValues,
  CatalogItem,
  SemanticOption,
} from './catalog-types'

const catalogSchema = z.object({
  name: z.string().trim().min(1, 'Ingresa el nombre').max(160),
  description: z.string().trim().max(500),
  semanticKind: z.string(),
  isActive: z.boolean(),
})

function defaultValues(
  item: CatalogItem | null,
  semanticOptions?: SemanticOption[],
): CatalogFormValues {
  return {
    name: item?.name ?? '',
    description: item?.description ?? '',
    semanticKind: semanticOptions?.[0]?.value ?? '',
    isActive: item?.isActive ?? true,
  }
}

function formTitle(item: CatalogItem | null): string {
  return item ? `Editar ${item.name}` : 'Nuevo registro'
}

type CatalogFieldsProps = {
  register: UseFormRegister<CatalogFormValues>
  errors: FieldErrors<CatalogFormValues>
  semanticOptions?: SemanticOption[]
  editing: boolean
  textLabel: string
}

function CatalogFields({
  register,
  errors,
  semanticOptions,
  editing,
  textLabel,
}: CatalogFieldsProps) {
  return (
    <>
      <FormField
        id="catalog-name"
        label="Nombre"
        error={errors.name?.message}
        {...register('name')}
      />
      {semanticOptions ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="catalog-semantic" className="text-sm font-medium">
            Tipo semántico
          </label>
          <Select
            id="catalog-semantic"
            disabled={editing}
            {...register('semanticKind')}
          >
            {semanticOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <label htmlFor="catalog-description" className="text-sm font-medium">
          {textLabel}
        </label>
        <Textarea id="catalog-description" {...register('description')} />
      </div>
      {editing ? (
        <div className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox id="catalog-active" {...register('isActive')} />
          <label htmlFor="catalog-active">Activo</label>
        </div>
      ) : null}
    </>
  )
}

export type CatalogFormProps = {
  item: CatalogItem | null
  semanticOptions?: SemanticOption[]
  textLabel: string
  onSave: (
    values: CatalogFormValues,
    item: CatalogItem | null,
  ) => Promise<unknown>
  onSaved: () => Promise<void>
  onClose: () => void
}

export function CatalogForm({
  item,
  semanticOptions,
  textLabel,
  onSave,
  onSaved,
  onClose,
}: CatalogFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CatalogFormValues>({
    resolver: zodResolver(catalogSchema),
    defaultValues: defaultValues(item, semanticOptions),
  })
  const mutation = useMutation({
    mutationFn: (values: CatalogFormValues) => onSave(values, item),
    onSuccess: async () => {
      await onSaved()
      toast.success(item ? 'Registro actualizado' : 'Registro creado')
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
        <CatalogFields
          register={register}
          errors={errors}
          semanticOptions={semanticOptions}
          editing={Boolean(item)}
          textLabel={textLabel}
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
