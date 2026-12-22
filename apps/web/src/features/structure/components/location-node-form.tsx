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
import { createLocationNode, updateLocationNode } from '../api/structure-api'
import type { LocationNode, LocationType } from '../schemas'
import {
  LocationNodePrimaryFields,
  LocationNodeRelationFields,
} from './location-node-fields'

const schema = z.object({
  nodeTypeId: z.string().uuid('Selecciona un tipo de nodo'),
  name: z.string().trim().min(1, 'Ingresa el nombre').max(160),
  parentId: z.string(),
  hasAccessControl: z.boolean(),
  isActive: z.boolean(),
})

type FormValues = z.infer<typeof schema>

function initialValues(
  item: LocationNode | null,
  types: LocationType[],
): FormValues {
  const defaultType = valueOr(valueOr(types[0], null)?.id, '')
  return {
    nodeTypeId: valueOr(item?.nodeTypeId, defaultType),
    name: valueOr(item?.name, ''),
    parentId: valueOr(item?.parentId, ''),
    hasAccessControl: valueOr(item?.hasAccessControl, false),
    isActive: valueOr(item?.isActive, true),
  }
}

function saveNode(item: LocationNode | null, values: FormValues) {
  const payload = {
    nodeTypeId: values.nodeTypeId,
    name: values.name,
    parentId: values.parentId || null,
    hasAccessControl: values.hasAccessControl,
  }
  return item
    ? updateLocationNode(item.id, { ...payload, isActive: values.isActive })
    : createLocationNode(payload)
}

type Props = {
  item: LocationNode | null
  nodes: LocationNode[]
  types: LocationType[]
  onClose: () => void
}

export function LocationNodeForm({ item, nodes, types, onClose }: Props) {
  const queryClient = useQueryClient()
  const parentOptions = useMemo(() => flattenTree(nodes), [nodes])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(item, types),
  })
  const mutation = useMutation({
    mutationFn: (values: FormValues) => saveNode(item, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: structureKeys.locationNodes,
      })
      toast.success(item ? 'Nodo actualizado' : 'Nodo creado')
      onClose()
    },
  })

  return (
    <Modal open onClose={onClose} title={item ? 'Editar nodo' : 'Nuevo nodo'}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <FormSection title="Datos del nodo">
          <LocationNodePrimaryFields
            register={register}
            errors={errors}
            types={types}
          />
        </FormSection>
        <FormSection title="Ubicación en el árbol">
          <LocationNodeRelationFields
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
