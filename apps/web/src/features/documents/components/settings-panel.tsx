import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { SectionHeader } from '@/components/shared/section-header'
import { useAuth } from '@/features/auth'
import { documentKeys } from '@/lib/query-keys'
import { fetchInstanceSettings } from '../api/documents-api'
import type { InstanceSettings } from '../schemas'
import { EmailSettingsForm } from './email-settings-form'
import { InstanceSettingsForm } from './instance-settings-form'
import { SettingsTabs, type SettingsTabId } from './settings-tabs'
import { UsageSettingsForm } from './usage-settings-form'

function ActiveSettingsForm({
  tab,
  settings,
  canManage,
}: {
  tab: SettingsTabId
  settings: InstanceSettings
  canManage: boolean
}) {
  if (tab === 'instance') {
    return <InstanceSettingsForm settings={settings} canManage={canManage} />
  }
  if (tab === 'qr-email' || tab === 'responsiva-email') {
    return (
      <EmailSettingsForm
        kind={tab === 'qr-email' ? 'qr' : 'responsiva'}
        settings={settings}
        canManage={canManage}
      />
    )
  }
  return <UsageSettingsForm settings={settings} canManage={canManage} />
}

function useSettingsData() {
  return useQuery({
    queryKey: documentKeys.settings,
    queryFn: fetchInstanceSettings,
  })
}

export function SettingsPanel() {
  const canManage = useAuth().can('catalogs.manage')
  const [tab, setTab] = useState<SettingsTabId>('instance')
  const query = useSettingsData()
  return (
    <section className="flex flex-col gap-4">
      <SectionHeader
        title="Ajustes"
        description="Datos de la instancia, plantillas de correo y conteo de uso."
      />
      {query.error ? <ErrorAlert error={query.error} /> : null}
      {query.isLoading ? <LoadingList /> : null}
      {query.data ? (
        <>
          <SettingsTabs tab={tab} onChange={setTab} />
          <div role="tabpanel">
            <ActiveSettingsForm
              tab={tab}
              settings={query.data}
              canManage={canManage}
            />
          </div>
        </>
      ) : null}
    </section>
  )
}
