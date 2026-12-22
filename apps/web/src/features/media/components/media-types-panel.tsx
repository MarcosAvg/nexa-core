import { CatalogPanel } from '@/components/shared/catalog-panel'
import { useAuth } from '@/features/auth'
import { mediaKeys } from '@/lib/query-keys'
import {
  createMediaType,
  deleteMediaType,
  fetchMediaTypes,
  updateMediaType,
} from '../api/media-api'
import type { MediaType } from '../schemas'

export function MediaTypesPanel() {
  const canManage = useAuth().can('catalogs.manage')
  return (
    <CatalogPanel<MediaType>
      title="Tipos de medio"
      description="Tipos configurables y agnósticos a proveedores."
      queryKey={mediaKeys.types}
      fetchItems={fetchMediaTypes}
      canManage={canManage}
      createItem={(values) =>
        createMediaType({
          name: values.name,
          description: values.description,
        })
      }
      updateItem={(id, values) =>
        updateMediaType(id, {
          name: values.name,
          description: values.description,
          isActive: values.isActive,
        })
      }
      deleteItem={deleteMediaType}
    />
  )
}
