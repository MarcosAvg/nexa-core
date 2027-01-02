import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'

import type { ExternalDetails } from '../domain/entry-form'
import type { ProvisionalOptions } from '../schemas'

export function ExternalPersonFields({
  external,
  units,
  onChange,
  disabled = false,
}: {
  external: ExternalDetails
  units: ProvisionalOptions['organizationalUnits']
  onChange: (value: ExternalDetails) => void
  disabled?: boolean
}) {
  const field = (key: keyof ExternalDetails, label: string) => (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={`external-${key}`} className="font-medium">
        {label}
      </label>
      <Input
        id={`external-${key}`}
        className="min-h-11"
        value={external[key]}
        disabled={disabled}
        onChange={(event) =>
          onChange({ ...external, [key]: event.target.value })
        }
      />
    </div>
  )

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {field('firstName', 'Nombres')}
      {field('lastName', 'Apellidos')}
      {field('employeeNumber', '# Empleado (opcional)')}
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="external-unit" className="font-medium">
          Unidad organizacional
        </label>
        <Select
          id="external-unit"
          className="min-h-11"
          value={external.organizationalUnitId}
          disabled={disabled}
          onChange={(event) =>
            onChange({ ...external, organizationalUnitId: event.target.value })
          }
        >
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {unit.name}
            </option>
          ))}
        </Select>
      </div>
    </div>
  )
}
