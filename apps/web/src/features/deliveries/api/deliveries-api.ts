import { apiFetch } from '@/lib/api-client'
import {
  pendingDeliveriesPageSchema,
  type DeliverySearch,
  type PendingDeliveriesPage,
} from '../schemas'

export async function fetchPendingDeliveries(
  query: DeliverySearch,
): Promise<PendingDeliveriesPage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: '20',
  })
  if (query.search) params.set('search', query.search)
  if (query.mediaTypeId) params.set('mediaTypeId', query.mediaTypeId)
  if (query.origin) params.set('origin', query.origin)
  const data = await apiFetch<unknown>(
    `/api/pending-deliveries?${params.toString()}`,
  )
  return pendingDeliveriesPageSchema.parse(data)
}
