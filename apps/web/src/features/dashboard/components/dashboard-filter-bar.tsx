import { X } from 'lucide-react'

import {
  accessSituationLabels,
  administrativeStatusLabels,
} from '@/features/personnel'
import {
  ticketOutcomeLabel,
  ticketStatusLabels,
  ticketTypeLabels,
} from '@/features/tickets'
import { useDashboardFilters } from '../hooks/dashboard-filters-context'
import {
  useMediaDashboard,
  usePersonnelDashboard,
} from '../hooks/use-dashboard-metrics'
import type {
  DashboardSearch,
  MediaDashboard,
  PersonnelDashboard,
} from '../schemas'

const AGE_LABELS: Record<string, string> = {
  under_1d: 'Menos de 1 día',
  '1_3d': '1 a 3 días',
  '3_7d': '3 a 7 días',
  over_7d: 'Más de 7 días',
}

type Chip = { key: keyof DashboardSearch; label: string }

function buildingChip(
  filters: DashboardSearch,
  data: PersonnelDashboard | undefined,
): Chip | null {
  if (!filters.pBuilding) return null
  const building = data?.byBuilding.find(
    (item) => item.buildingId === filters.pBuilding,
  )
  return {
    key: 'pBuilding',
    label: `Edificio: ${building?.buildingName ?? 'Seleccionado'}`,
  }
}

function floorChip(
  filters: DashboardSearch,
  data: PersonnelDashboard | undefined,
): Chip | null {
  if (!filters.pFloor) return null
  const floor = data?.byFloor.find((item) => item.floorId === filters.pFloor)
  return {
    key: 'pFloor',
    label: `Piso: ${floor?.floorName ?? 'Seleccionado'}`,
  }
}

function unitChip(
  filters: DashboardSearch,
  data: PersonnelDashboard | undefined,
): Chip | null {
  if (!filters.pUnit) return null
  const unit = data?.byUnit.find((item) => item.unitId === filters.pUnit)
  return {
    key: 'pUnit',
    label: `Unidad: ${unit?.unitName ?? 'Seleccionada'}`,
  }
}

function statusChip(filters: DashboardSearch): Chip | null {
  if (!filters.pStatus) return null
  return {
    key: 'pStatus',
    label: `Estado: ${administrativeStatusLabels[filters.pStatus] ?? filters.pStatus}`,
  }
}

function accessChip(filters: DashboardSearch): Chip | null {
  if (!filters.pAccess) return null
  return {
    key: 'pAccess',
    label: `Situación: ${accessSituationLabels[filters.pAccess] ?? filters.pAccess}`,
  }
}

function personnelChips(
  filters: DashboardSearch,
  data: PersonnelDashboard | undefined,
): Chip[] {
  return [
    buildingChip(filters, data),
    floorChip(filters, data),
    unitChip(filters, data),
    statusChip(filters),
    accessChip(filters),
  ].filter((chip): chip is Chip => chip !== null)
}

function mediaChips(
  filters: DashboardSearch,
  data: MediaDashboard | undefined,
): Chip[] {
  if (!filters.mType) return []
  const type = data?.byType.find((item) => item.mediaTypeId === filters.mType)
  return [
    { key: 'mType', label: `Tipo de medio: ${type?.name ?? 'Seleccionado'}` },
  ]
}

function ticketChips(filters: DashboardSearch): Chip[] {
  const chips: Chip[] = []
  if (filters.tStatus) {
    chips.push({
      key: 'tStatus',
      label: `Estado del tiquet: ${ticketStatusLabels[filters.tStatus] ?? filters.tStatus}`,
    })
  }
  if (filters.tType) {
    chips.push({
      key: 'tType',
      label: `Tipo de tiquet: ${ticketTypeLabels[filters.tType] ?? filters.tType}`,
    })
  }
  if (filters.tOutcome) {
    chips.push({
      key: 'tOutcome',
      label: `Resultado: ${ticketOutcomeLabel(filters.tOutcome) || filters.tOutcome}`,
    })
  }
  if (filters.tAge) {
    chips.push({
      key: 'tAge',
      label: `Antigüedad: ${AGE_LABELS[filters.tAge] ?? filters.tAge}`,
    })
  }
  return chips
}

function FilterChip({ chip, onRemove }: { chip: Chip; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Quitar filtro ${chip.label}`}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
    >
      {chip.label}
      <X aria-hidden="true" className="size-3.5" />
    </button>
  )
}

export function DashboardFilterBar() {
  const { filters, setFilter, clearFilters } = useDashboardFilters()
  const personnel = usePersonnelDashboard()
  const media = useMediaDashboard()
  const chips = [
    ...personnelChips(filters, personnel.data),
    ...mediaChips(filters, media.data),
    ...ticketChips(filters),
  ]
  if (chips.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-muted-foreground">Filtros activos:</span>
      {chips.map((chip) => (
        <FilterChip
          key={chip.key}
          chip={chip}
          onRemove={() => setFilter({ [chip.key]: '' })}
        />
      ))}
      <button
        type="button"
        onClick={clearFilters}
        className="min-h-11 rounded-md px-2 font-medium text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
      >
        Limpiar filtros
      </button>
    </div>
  )
}
