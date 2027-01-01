import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { ExportMenu } from '@/components/shared/export-menu'
import { LoadingList } from '@/components/shared/loading-list'
import { PageHeader } from '@/components/shared/page-header'
import { RetryAlert } from '@/components/shared/retry-alert'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { provisionalAccessKeys } from '@/lib/query-keys'

import {
  downloadProvisionalExport,
  fetchProvisionalOptions,
} from '../api/provisional-access-api'
import type { ProvisionalOptions, ProvisionalSearch } from '../schemas'
import { CreateEntryDialog } from './create-entry-dialog'
import { EntriesPanel } from './entries-panel'
import { EntryFilters } from './entry-filters'
import { MetricsPanel } from './metrics-panel'
import { PassesPanel } from './passes-panel'
import { ReasonsPanel } from './reasons-panel'
import { ScanPassPanel } from './scan-pass-panel'

type Tab = 'entries' | 'metrics' | 'passes' | 'reasons'

const TAB_LABELS: Record<Tab, string> = {
  entries: 'Registros',
  metrics: 'Resumen',
  passes: 'Pases temporales',
  reasons: 'Motivos',
}

function TabButtons({
  tab,
  showReasons,
  onChange,
}: {
  tab: Tab
  showReasons: boolean
  onChange: (tab: Tab) => void
}) {
  const tabs: Tab[] = showReasons
    ? ['entries', 'metrics', 'passes', 'reasons']
    : ['entries', 'metrics', 'passes']
  return (
    <div className="flex flex-wrap gap-2">
      {tabs.map((item) => (
        <Button
          key={item}
          type="button"
          size="sm"
          className="min-h-11"
          variant={tab === item ? 'default' : 'outline'}
          aria-pressed={tab === item}
          onClick={() => onChange(item)}
        >
          {TAB_LABELS[item]}
        </Button>
      ))}
    </div>
  )
}

function ProvisionalExportMenu({ query }: { query: ProvisionalSearch }) {
  return (
    <ExportMenu
      filenamePrefix="Acceso_Provisional_Nexa"
      options={[
        {
          label: 'Exportar (filtro actual)',
          loadFile: () => downloadProvisionalExport(query),
        },
        {
          label: 'Todas las unidades (ZIP)',
          loadFile: () =>
            downloadProvisionalExport(query, {
              group: 'unit',
              format: 'zip',
            }),
          extension: 'zip',
        },
      ]}
    />
  )
}

function HeaderActions({
  query,
  canRegister,
  canView,
  onCreate,
}: {
  query: ProvisionalSearch
  canRegister: boolean
  canView: boolean
  onCreate: () => void
}) {
  return (
    <>
      {canRegister ? (
        <Button type="button" className="min-h-11" onClick={onCreate}>
          <Plus aria-hidden="true" />
          Registrar
        </Button>
      ) : null}
      {canView ? <ProvisionalExportMenu query={query} /> : null}
    </>
  )
}

function TabContent({
  tab,
  query,
  options,
  canManage,
  canCatalogs,
  onUpdate,
}: {
  tab: Tab
  query: ProvisionalSearch
  options: ProvisionalOptions
  canManage: boolean
  canCatalogs: boolean
  onUpdate: (patch: Partial<ProvisionalSearch>) => void
}) {
  if (tab === 'metrics') return <MetricsPanel query={query} />
  if (tab === 'passes') return <PassesPanel canManage={canManage} />
  if (tab === 'reasons') return canCatalogs ? <ReasonsPanel /> : null
  return (
    <EntriesPanel
      query={query}
      options={options}
      canManage={canManage}
      onUpdate={onUpdate}
    />
  )
}

type BodyProps = {
  query: ProvisionalSearch
  optionsQuery: UseQueryResult<ProvisionalOptions>
  tab: Tab
  canView: boolean
  canRegister: boolean
  canManage: boolean
  canCatalogs: boolean
  createOpen: boolean
  setCreateOpen: (open: boolean) => void
  onUpdate: (patch: Partial<ProvisionalSearch>) => void
}

function RegisterOnlyView(props: BodyProps & { options: ProvisionalOptions }) {
  if (!props.canRegister) {
    return (
      <p className="text-sm text-muted-foreground">
        No tienes permisos para registrar accesos provisionales.
      </p>
    )
  }
  return (
    <>
      <ScanPassPanel
        options={props.options}
        initialToken={props.query.token || undefined}
        paused={props.createOpen}
        onTokenHandled={() => {
          if (props.query.token) props.onUpdate({ token: '' })
        }}
      />
      {props.createOpen ? (
        <CreateEntryDialog
          open
          options={props.options}
          onClose={() => props.setCreateOpen(false)}
        />
      ) : null}
    </>
  )
}

function BodyContent(props: BodyProps) {
  const options = props.optionsQuery.data
  if (!options) return null
  if (!props.canView) return <RegisterOnlyView {...props} options={options} />
  return (
    <>
      {props.tab === 'entries' && props.canRegister ? (
        <ScanPassPanel
          options={options}
          initialToken={props.query.token || undefined}
          paused={props.createOpen}
          onTokenHandled={() => {
            if (props.query.token) props.onUpdate({ token: '' })
          }}
        />
      ) : null}
      {props.tab === 'entries' || props.tab === 'metrics' ? (
        <EntryFilters
          query={props.query}
          options={options}
          onUpdate={props.onUpdate}
        />
      ) : null}
      <TabContent
        tab={props.tab}
        query={props.query}
        options={options}
        canManage={props.canManage}
        canCatalogs={props.canCatalogs}
        onUpdate={props.onUpdate}
      />
      {props.createOpen ? (
        <CreateEntryDialog
          open
          options={options}
          onClose={() => props.setCreateOpen(false)}
        />
      ) : null}
    </>
  )
}

function PageBody(props: BodyProps) {
  if (props.optionsQuery.isLoading) return <LoadingList />
  if (props.optionsQuery.error) {
    return (
      <RetryAlert
        error={props.optionsQuery.error}
        onRetry={() => void props.optionsQuery.refetch()}
      />
    )
  }
  return <BodyContent {...props} />
}

export function ProvisionalAccessPage({
  query,
  onUpdate,
}: {
  query: ProvisionalSearch
  onUpdate: (patch: Partial<ProvisionalSearch>) => void
}) {
  const { can } = useAuth()
  const canRegister = can('provisional_access.register')
  const canView = can('provisional_access.view')
  const [tab, setTab] = useState<Tab>('entries')
  const [createOpen, setCreateOpen] = useState(false)
  const optionsQuery = useQuery({
    queryKey: provisionalAccessKeys.options,
    queryFn: fetchProvisionalOptions,
  })
  return (
    <>
      <PageHeader
        title="Acceso provisional"
        description="Registro de personas que ingresan sin su medio de acceso, pases temporales y métricas."
        actions={
          <HeaderActions
            query={query}
            canRegister={canRegister}
            canView={canView}
            onCreate={() => setCreateOpen(true)}
          />
        }
      />
      {canView ? (
        <TabButtons
          tab={tab}
          showReasons={can('catalogs.manage')}
          onChange={setTab}
        />
      ) : null}
      <PageBody
        query={query}
        optionsQuery={optionsQuery}
        tab={tab}
        canView={canView}
        canRegister={canRegister}
        canManage={can('provisional_access.manage')}
        canCatalogs={can('catalogs.manage')}
        createOpen={createOpen}
        setCreateOpen={setCreateOpen}
        onUpdate={onUpdate}
      />
    </>
  )
}
