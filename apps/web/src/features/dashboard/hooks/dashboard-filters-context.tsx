import { createContext, useContext, type ReactNode } from 'react'

import { emptyDashboardFilters, type DashboardSearch } from '../schemas'

type DashboardFiltersValue = {
  filters: DashboardSearch
  setFilter: (patch: Partial<DashboardSearch>) => void
  toggleFilter: (key: keyof DashboardSearch, value: string) => void
  clearFilters: () => void
}

const DashboardFiltersContext = createContext<DashboardFiltersValue | null>(
  null,
)

export function DashboardFiltersProvider({
  filters,
  onChange,
  children,
}: {
  filters: DashboardSearch
  onChange: (patch: Partial<DashboardSearch>) => void
  children: ReactNode
}) {
  const value: DashboardFiltersValue = {
    filters,
    setFilter: onChange,
    toggleFilter: (key, value) =>
      onChange({ [key]: filters[key] === value ? '' : value }),
    clearFilters: () => onChange(emptyDashboardFilters),
  }
  return (
    <DashboardFiltersContext.Provider value={value}>
      {children}
    </DashboardFiltersContext.Provider>
  )
}

export function useDashboardFilters(): DashboardFiltersValue {
  const value = useContext(DashboardFiltersContext)
  if (!value) {
    throw new Error(
      'useDashboardFilters debe usarse dentro de DashboardFiltersProvider',
    )
  }
  return value
}
