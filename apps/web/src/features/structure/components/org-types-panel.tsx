import { CatalogPanel } from '@/components/shared/catalog-panel'
import { useAuth } from '@/features/auth'
import { structureKeys } from '@/lib/query-keys'
import {
  createOrgType,
  deleteOrgType,
  fetchOrgTypes,
  updateOrgType,
} from '../api/structure-api'
import type { OrgType } from '../schemas'

export function OrgTypesPanel() {
  const canManage = useAuth().can('catalogs.manage')
  return (
    <CatalogPanel<OrgType>
      title="Tipos de unidad organizacional"
      description="Etiquetas configurables para la adscripción del personal."
      queryKey={structureKeys.orgTypes}
      fetchItems={fetchOrgTypes}
      canManage={canManage}
      createItem={(values) =>
        createOrgType({ name: values.name, description: values.description })
      }
      updateItem={(id, values) =>
        updateOrgType(id, {
          name: values.name,
          description: values.description,
          isActive: values.isActive,
        })
      }
      deleteItem={deleteOrgType}
    />
  )
}
