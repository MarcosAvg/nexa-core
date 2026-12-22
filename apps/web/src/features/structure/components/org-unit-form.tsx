import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { structureKeys } from '@/lib/query-keys'
import { flattenTree } from '@/lib/tree'
import { valueOr } from '@/lib/utils'
import { createOrgUnit, updateOrgUnit } from '../api/structure-api'
import type { OrganizationalUnit, OrgType } from '../schemas'
import { OrgUnitPrimaryFields, OrgUnitRelationFields } from './org-unit-fields'

const schema = z.object({
  unitTypeId: z.string().uuid('Selecciona un tipo de unidad'),
  name: z.string().trim().min(1, 'Ingresa el nombre').max(160),
  parentId: z.string(),
  isActive: z.boolean(),
})

type FormValues = z.infer<typeof schema>

function initialValues(
  item: OrganizationalUnit | null,
  types: OrgType[],
): FormValues {
  const defaultType = valueOr(valueOr(types[0], null)?.id, '')
  return {
    unitTypeId: valueOr(item?.unitTypeId, defaultType),
    name: valueOr(item?.name, ''),
    parentId: valueOr(item?.parentId, ''),
    isActive: valueOr(item?.isActive, true),
  }
}

function saveUnit(item: OrganizationalUnit | null, values: FormValues) {
  const payload = {
    unitTypeId: values.unitTypeId,
    name: values.name,
    parentId: values.parentId || null,
  }
  return item
    ? updateOrgUnit(item.id, { ...payload, isActive: values.isActive })
    : createOrgUnit(payload)
}

type Props = {
  item: OrganizationalUnit | null
  units: OrganizationalUnit[]
  types: OrgType[]
  onClose: () => void
}

export function OrgUnitForm({ item, units, types, onClose }: Props) {
  const queryClient = useQueryClient()
  const parentOptions = useMemo(() => flattenTree(units), [units])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(item, types),
  })
  const mutation = useMutation({
    mutationFn: (values: FormValues) => saveUnit(item, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: structureKeys.organizationalUnits,
      })
      toast.success(item ? 'Unidad actualizada' : 'Unidad creada')
      onClose()
    },
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={item ? 'Editar unidad' : 'Nueva unidad'}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <FormSection title="Datos de la unidad">
          <OrgUnitPrimaryFields
            register={register}
            errors={errors}
            types={types}
          />
        </FormSection>
        <FormSection title="Jerarquía">
          <OrgUnitRelationFields
            register={register}
            parentOptions={parentOptions}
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
