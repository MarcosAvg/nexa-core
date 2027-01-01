import { useMemo, useState } from 'react'

import { Input } from '@/components/ui/input'
import { flattenTree, treePath } from '@/lib/tree'
import type { OrganizationalUnit } from '../schemas'

function ParentRadio({
  value,
  label,
  checked,
  onSelect,
}: {
  value: string
  label: string
  checked: boolean
  onSelect: (value: string) => void
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-muted/50">
      <input
        type="radio"
        name="parent-unit"
        value={value}
        className="accent-primary"
        checked={checked}
        onChange={() => onSelect(value)}
      />
      <span className="min-w-0 truncate">{label}</span>
    </label>
  )
}

export function OrgUnitParentPicker({
  units,
  value,
  onChange,
  excludeIds,
}: {
  units: OrganizationalUnit[]
  value: string
  onChange: (value: string) => void
  excludeIds: Set<string>
}) {
  const [search, setSearch] = useState('')
  const options = useMemo(
    () =>
      flattenTree(units)
        .filter((unit) => !excludeIds.has(unit.id))
        .map((unit) => ({ id: unit.id, path: treePath(units, unit.id) })),
    [units, excludeIds],
  )
  const query = search.trim().toLowerCase()
  const visible = query
    ? options.filter((option) => option.path.toLowerCase().includes(query))
    : options
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">Depende de</legend>
      <Input
        aria-label="Buscar unidad superior"
        placeholder="Buscar unidad…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div
        role="radiogroup"
        aria-label="Unidad superior"
        className="max-h-64 overflow-y-auto rounded-lg border p-1"
      >
        <ParentRadio
          value=""
          label="Sin unidad superior"
          checked={!value}
          onSelect={onChange}
        />
        {visible.length === 0 ? (
          <p className="p-2 text-sm text-muted-foreground">Sin resultados</p>
        ) : (
          visible.map((option) => (
            <ParentRadio
              key={option.id}
              value={option.id}
              label={option.path}
              checked={value === option.id}
              onSelect={onChange}
            />
          ))
        )}
      </div>
    </fieldset>
  )
}
