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

function valueChips<T extends string>(
  key: string,
  values: T[],
  labelFor: (value: string) => string,
  update: (next: T[]) => void,
): FilterChip[] {
  return values.map((value) => ({
    key: `${key}:${value}`,
    label: labelFor(value),
    onRemove: () => update(values.filter((item) => item !== value)),
  }))
}

export function buildMediaChips(context: ChipContext): FilterChip[] {
  const { query, types, nodes, units, onUpdate } = context
  const buildings = buildingOptions(nodes)
  return [
    ...valueChips(
      'status',
      query.status,
      (value) => mediaStatusLabels[value] ?? value,
      (status) => onUpdate({ status, page: 1 }),
    ),
    ...valueChips(
      'mediaTypeId',
      query.mediaTypeId,
      (value) => types.find((item) => item.id === value)?.name ?? 'Tipo',
      (mediaTypeId) => onUpdate({ mediaTypeId, page: 1 }),
    ),
    ...valueChips(
      'buildingId',
      query.buildingId,
      (value) =>
        buildings.find((item) => item.id === value)?.name ?? 'Edificio',
      (buildingId) => onUpdate({ buildingId, page: 1 }),
    ),
    ...valueChips(
      'organizationalUnitId',
      query.organizationalUnitId,
      (value) => units.find((item) => item.id === value)?.name ?? 'Unidad',
      (organizationalUnitId) => onUpdate({ organizationalUnitId, page: 1 }),
    ),
  ]
}
