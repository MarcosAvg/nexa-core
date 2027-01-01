import { apiFetch, apiFetchBlob } from '@/lib/api-client'
import { appendList } from '@/lib/search-params'
import {
  pendingDeliveriesPageSchema,
  type DeliverySearch,
  type PendingDeliveriesPage,
} from '../schemas'

function filterParams(query: DeliverySearch): URLSearchParams {
  const params = new URLSearchParams()
  if (query.search) params.set('search', query.search)
  appendList(params, 'mediaTypeId', query.mediaTypeId)
  appendList(params, 'origin', query.origin)
  appendList(params, 'step', query.step)
  appendList(params, 'organizationalUnitId', query.organizationalUnitId)
  appendList(params, 'buildingId', query.buildingId)
  appendList(params, 'baseFloorId', query.baseFloorId)
  return params
}

export async function fetchPendingDeliveries(
  query: DeliverySearch,
): Promise<PendingDeliveriesPage> {
  const params = filterParams(query)
  params.set('page', String(query.page))
  params.set('pageSize', '20')
  const data = await apiFetch<unknown>(
    `/api/pending-deliveries?${params.toString()}`,
  )
  return pendingDeliveriesPageSchema.parse(data)
}

export function downloadPendingDeliveriesExport(
  query: DeliverySearch,
  options: { group?: 'unit'; format?: 'zip' } = {},
): Promise<Blob> {
  const params = filterParams(query)
  if (options.group) params.set('group', options.group)
  if (options.format) params.set('format', options.format)
  return apiFetchBlob(`/api/pending-deliveries/export?${params.toString()}`)
}
