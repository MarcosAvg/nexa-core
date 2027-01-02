import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { SettingsPanel, TemplatesPanel } from '@/features/documents'
import { useAuth } from '@/features/auth'
import { fetchMediaTypes, MediaTypesPanel } from '@/features/media'
import { mediaKeys } from '@/lib/query-keys'
import { BuildingSection } from './building-section'
import { OrganizationSection } from './organization-section'
import { SchedulePanel } from './schedule-panel'

const TABS = [
  { id: 'locations', label: 'Edificios', catalog: false },
  { id: 'organization', label: 'Organización', catalog: false },
  { id: 'schedules', label: 'Horarios', catalog: true },
  { id: 'media-types', label: 'Tipos de medio', catalog: true },
  { id: 'templates', label: 'Plantillas', catalog: true },
  { id: 'settings', label: 'Ajustes', catalog: true },
] as const

type TabId = (typeof TABS)[number]['id']

export function StructurePage() {
  const { can } = useAuth()
  const [tab, setTab] = useState<TabId>('locations')
  const canCatalogs = can('catalogs.view')
  const mediaTypes = useQuery({
    queryKey: mediaKeys.types,
    queryFn: fetchMediaTypes,
    enabled: canCatalogs,
  })
  const visibleTabs = TABS.filter((item) => !item.catalog || canCatalogs)

  return (
    <>
      <PageHeader
        title="Estructura y catálogos"
        description="Configura el árbol físico, las unidades organizacionales y los catálogos de la instancia."
      />
      <div
        role="tablist"
        aria-label="Secciones de estructura"
        className="flex flex-wrap gap-2"
      >
        {visibleTabs.map((item) => (
          <Button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            variant={tab === item.id ? 'default' : 'outline'}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <div role="tabpanel" className="flex flex-col gap-8">
        {tab === 'locations' ? <BuildingSection /> : null}
        {tab === 'organization' ? <OrganizationSection /> : null}
        {tab === 'schedules' ? <SchedulePanel /> : null}
        {tab === 'media-types' ? <MediaTypesPanel /> : null}
        {tab === 'templates' ? (
          <TemplatesPanel
            mediaTypes={(mediaTypes.data ?? []).map((type) => ({
              id: type.id,
              name: type.name,
            }))}
          />
        ) : null}
        {tab === 'settings' ? <SettingsPanel /> : null}
      </div>
    </>
  )
}
