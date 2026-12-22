import type { FilterChip } from '@/components/shared/filter-chips'
import { buildingOptions } from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { mediaStatusLabels } from '../domain/labels'
import type { MediaSearch, MediaType } from '../schemas'

type ChipContext = {
  query: MediaSearch
  types: MediaType[]
  nodes: LocationNode[]
  units: OrganizationalUnit[]
  onUpdate: (patch: Partial<MediaSearch>) => void
}

function statusChip({ query, onUpdate }: ChipContext): FilterChip[] {
  if (!query.status) return []
  return [
    {
      key: 'status',
      label: mediaStatusLabels[query.status] ?? query.status,
      onRemove: () => onUpdate({ status: '', page: 1 }),
    },
  ]
}

function typeChip({ query, types, onUpdate }: ChipContext): FilterChip[] {
  if (!query.mediaTypeId) return []
  const type = types.find((item) => item.id === query.mediaTypeId)
  return [
    {
      key: 'mediaTypeId',
      label: type?.name ?? 'Tipo',
      onRemove: () => onUpdate({ mediaTypeId: '', page: 1 }),
    },
  ]
}

function buildingChip({ query, nodes, onUpdate }: ChipContext): FilterChip[] {
  if (!query.buildingId) return []
  const building = buildingOptions(nodes).find(
    (item) => item.id === query.buildingId,
  )
  return [
    {
      key: 'buildingId',
      label: building?.name ?? 'Edificio',
      onRemove: () => onUpdate({ buildingId: '', page: 1 }),
    },
  ]
}

function unitChip({ query, units, onUpdate }: ChipContext): FilterChip[] {
  if (!query.organizationalUnitId) return []
  const unit = units.find((item) => item.id === query.organizationalUnitId)
  return [
    {
      key: 'organizationalUnitId',
      label: unit?.name ?? 'Unidad',
      onRemove: () => onUpdate({ organizationalUnitId: '', page: 1 }),
    },
  ]
}

export function buildMediaChips(context: ChipContext): FilterChip[] {
  return [
    ...statusChip(context),
    ...typeChip(context),
    ...buildingChip(context),
    ...unitChip(context),
  ]
}
