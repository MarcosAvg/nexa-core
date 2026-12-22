import type { FieldErrors, UseFormRegister } from 'react-hook-form'

import { FormField } from '@/components/shared/form-field'
import { Checkbox } from '@/components/ui/checkbox'
import { Select } from '@/components/ui/select'
import type { FlatScopeNode } from '@/lib/tree'
import type { LocationType } from '../schemas'

type NodeFormValues = {
  nodeTypeId: string
  name: string
  parentId: string
  hasAccessControl: boolean
  isActive: boolean
}

type CommonProps = {
  register: UseFormRegister<NodeFormValues>
  errors: FieldErrors<NodeFormValues>
}

export function LocationNodePrimaryFields({
  register,
  errors,
  types,
}: CommonProps & { types: LocationType[] }) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor="node-type" className="text-sm font-medium">
          Tipo de nodo
        </label>
        <Select id="node-type" {...register('nodeTypeId')}>
          <option value="">Selecciona un tipo</option>
          {types.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name} ({type.semanticKind})
            </option>
          ))}
        </Select>
        {errors.nodeTypeId ? (
          <p className="text-xs text-destructive">
            {errors.nodeTypeId.message}
          </p>
        ) : null}
      </div>
      <FormField
        id="node-name"
        label="Nombre"
        error={errors.name?.message}
        {...register('name')}
      />
    </>
  )
}

export function LocationNodeRelationFields({
  register,
  parentOptions,
  itemId,
  editing,
}: {
  register: UseFormRegister<NodeFormValues>
  parentOptions: Array<FlatScopeNode & { id: string; name: string }>
  itemId?: string
  editing: boolean
}) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor="node-parent" className="text-sm font-medium">
          Nodo padre
        </label>
        <Select id="node-parent" {...register('parentId')}>
          <option value="">Sin padre (solo edificio)</option>
          {parentOptions
            .filter((node) => node.id !== itemId)
            .map((node) => (
              <option key={node.id} value={node.id}>
                {'— '.repeat(Math.min(node.depth, 5))}
                {node.name}
              </option>
            ))}
        </Select>
      </div>
      <div className="flex min-h-11 items-center gap-2 text-sm">
        <Checkbox id="node-access" {...register('hasAccessControl')} />
        <label htmlFor="node-access">Tiene control de acceso</label>
      </div>
      {editing ? (
        <div className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox id="node-active" {...register('isActive')} />
          <label htmlFor="node-active">Nodo activo</label>
        </div>
      ) : null}
    </>
  )
}
