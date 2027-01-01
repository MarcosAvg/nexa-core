import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { useAuth } from '@/features/auth'
import { fetchPersonAccessOptions } from '@/features/personnel'
import { personnelKeys } from '@/lib/query-keys'
import { downloadPersonnelGrowthExport } from '../api/dashboard-api'
import type { GrowthBreakdownKind } from '../domain/growth'
import { usePersonnelGrowth } from '../hooks/use-dashboard-metrics'
import type { PersonnelGrowthQuery } from '../schemas'
import { PersonnelGrowthCardView } from './personnel-growth-view'

export { GrowthBreakdown } from './personnel-growth-parts'
export { PersonnelGrowthCardView } from './personnel-growth-view'

export function PersonnelGrowthCard() {
  const { can } = useAuth()
  const canView = can('personnel.view')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [mediaTypeId, setMediaTypeId] = useState('')
  const [breakdown, setBreakdown] = useState<GrowthBreakdownKind>('unit')
  const query: PersonnelGrowthQuery = {}
  if (from) query.from = from
  if (to) query.to = to
  if (mediaTypeId) query.mediaTypeId = mediaTypeId
  const growth = usePersonnelGrowth(query)
  const optionsQuery = useQuery({
    queryKey: personnelKeys.accessOptions,
    queryFn: fetchPersonAccessOptions,
    enabled: canView,
  })
  if (!growth.enabled) return null
  return (
    <PersonnelGrowthCardView
      data={growth.data ?? null}
      loading={growth.isLoading}
      error={Boolean(growth.error)}
      from={from}
      to={to}
      mediaTypeId={mediaTypeId}
      mediaTypes={optionsQuery.data?.mediaTypes ?? []}
      breakdown={breakdown}
      onFromChange={setFrom}
      onToChange={setTo}
      onMediaTypeChange={setMediaTypeId}
      onBreakdownChange={setBreakdown}
      loadExport={() => downloadPersonnelGrowthExport(query)}
    />
  )
}
