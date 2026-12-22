import { CatalogPanel } from '@/components/shared/catalog-panel'
import { useAuth } from '@/features/auth'
import { structureKeys } from '@/lib/query-keys'
import {
  createLocationType,
  deleteLocationType,
  fetchLocationTypes,
  updateLocationType,
} from '../api/structure-api'
import { semanticKinds, type LocationType, type SemanticKind } from '../schemas'

const semanticOptions = [
  { value: 'building', label: 'Edificio' },
  { value: 'floor', label: 'Piso' },
  { value: 'special_access', label: 'Acceso especial' },
  { value: 'other_area', label: 'Otra área' },
]

function toSemanticKind(value: string): SemanticKind {
  return semanticKinds.find((kind) => kind === value) ?? 'other_area'
}

export function LocationTypesPanel() {
  const canManage = useAuth().can('catalogs.manage')
  return (
    <CatalogPanel<LocationType>
      title="Tipos de nodo"
      description="Catálogo de tipos visibles de la estructura física."
      queryKey={structureKeys.locationTypes}
      fetchItems={fetchLocationTypes}
      canManage={canManage}
      semanticOptions={semanticOptions}
      createItem={(values) =>
        createLocationType({
          name: values.name,
          description: values.description,
          semanticKind: toSemanticKind(values.semanticKind),
        })
      }
      updateItem={(id, values) =>
        updateLocationType(id, {
          name: values.name,
          description: values.description,
          isActive: values.isActive,
        })
      }
      deleteItem={deleteLocationType}
    />
  )
}
