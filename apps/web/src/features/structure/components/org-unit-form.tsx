import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { structureKeys } from '@/lib/query-keys'
import { valueOr } from '@/lib/utils'
import { createOrgUnit, updateOrgUnit } from '../api/structure-api'
import type { OrganizationalUnit } from '../schemas'
import { OrgUnitPrimaryFields, OrgUnitRelationFields } from './org-unit-fields'

const schema = z.object({
  name: z.string().trim().min(1, 'Ingresa el nombre').max(160),
  parentId: z.string(),
  isActive: z.boolean(),
})

type FormValues = z.infer<typeof schema>

function initialValues(
  item: OrganizationalUnit | null,
  defaultParentId: string | null,
): FormValues {
  return {
    name: valueOr(item?.name, ''),
    parentId: valueOr(item?.parentId ?? defaultParentId, ''),
    isActive: valueOr(item?.isActive, true),
  }
}

function saveUnit(item: OrganizationalUnit | null, values: FormValues) {
  const payload = {
    name: values.name,
    parentId: values.parentId || null,
  }
  return item
    ? updateOrgUnit(item.id, { ...payload, isActive: values.isActive })
    : createOrgUnit(payload)
}

type Props = {
  item: OrganizationalUnit | null
  defaultParentId?: string | null
  units: OrganizationalUnit[]
  onClose: () => void
}

function formTitle(item: OrganizationalUnit | null, parentId: string | null) {
  if (item) return 'Editar unidad'
  return parentId ? 'Nueva subunidad' : 'Nueva unidad'
}

function useSaveUnit(item: OrganizationalUnit | null, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: FormValues) => saveUnit(item, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: structureKeys.organizationalUnits,
      })
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
      toast.success(item ? 'Unidad actualizada' : 'Unidad creada')
      onClose()
    },
  })
}

export function OrgUnitForm({
  item,
  defaultParentId = null,
  units,
  onClose,
}: Props) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(item, defaultParentId),
  })
  const mutation = useSaveUnit(item, onClose)
  return (
    <Modal
      open
      onClose={onClose}
      title={formTitle(item, defaultParentId)}
      description="Las unidades organizacionales agrupan áreas y equipos; una unidad puede depender de otra."
      className="max-w-xl"
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <FormSection title="Datos de la unidad">
          <OrgUnitPrimaryFields register={register} errors={errors} />
        </FormSection>
        <FormSection title="Ubicación en la organización">
          <OrgUnitRelationFields
            register={register}
            control={control}
            errors={errors}
            units={units}
            itemId={item?.id}
            editing={Boolean(item)}
          />
        </FormSection>
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}
