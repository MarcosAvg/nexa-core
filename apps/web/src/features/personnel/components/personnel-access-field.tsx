import { ErrorAlert } from '@/components/shared/error-alert'
import { FormSection } from '@/components/shared/form-section'
import type { PersonAccessOptions, PersonAccessPayload } from '../schemas'
import { PersonAccessSelector } from './person-access-selector'

export function PersonnelAccessField({
  options,
  error,
  loading,
  buildingId,
  value,
  onChange,
}: {
  options: PersonAccessOptions | undefined
  error: unknown
  loading: boolean
  buildingId: string
  value: PersonAccessPayload
  onChange: (next: PersonAccessPayload) => void
}) {
  return (
    <FormSection title="Accesos autorizados" className="gap-3 p-3">
      {error ? (
        <ErrorAlert error={error} />
      ) : loading || !options ? (
        <p className="text-sm text-muted-foreground">Cargando accesos…</p>
      ) : (
        <PersonAccessSelector
          options={options}
          baseBuildingId={buildingId}
          value={value}
          onChange={onChange}
        />
      )}
    </FormSection>
  )
}
