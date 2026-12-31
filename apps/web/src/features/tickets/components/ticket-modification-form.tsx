import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { ResolutionNoteField } from '@/components/shared/resolution-note-field'
import {
  PersonAccessSelector,
  PersonnelAccountSection,
  PersonnelFields,
} from '@/features/personnel'
import type { OrganizationalUnit, Schedule } from '@/features/structure'
import type { AccountOption } from '../domain/modification-comparison'
import { useModificationResolve } from '../hooks/use-modification-resolve'
import { CreationMediaSection } from './ticket-creation-media'

function ModificationAccessSection({
  form,
}: {
  form: ReturnType<typeof useModificationResolve>
}) {
  if (form.access === null) return null
  return (
    <FormSection title="Accesos autorizados" className="gap-3 p-3">
      {form.accessOptions.error ? (
        <ErrorAlert error={form.accessOptions.error} />
      ) : form.accessOptions.data ? (
        <PersonAccessSelector
          options={form.accessOptions.data}
          baseBuildingId={form.buildingId}
          value={form.access}
          onChange={form.media.updateAccess}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Cargando accesos…</p>
      )}
    </FormSection>
  )
}

export function ModificationResolveForm({
  ticketId,
  form,
  units,
  accounts,
  schedules,
  onClose,
}: {
  ticketId: string
  form: ReturnType<typeof useModificationResolve>
  units: OrganizationalUnit[]
  accounts: AccountOption[]
  schedules: Schedule[]
  onClose: () => void
}) {
  return (
    <>
      <PersonnelFields
        register={form.register}
        errors={form.errors}
        control={form.control}
        getValues={form.getValues}
        setValue={form.setValue}
        units={units}
        buildings={form.buildings}
        floors={form.floors}
        schedules={schedules}
      />
      <ModificationAccessSection form={form} />
      <CreationMediaSection
        ticketId={ticketId}
        requirements={form.requirements}
        personName={form.personName}
        canManageMedia={form.canManageMedia}
        onAssignmentChange={form.media.setAssignment}
        onRemoveFloors={form.media.clearType}
      />
      <PersonnelAccountSection register={form.register} accounts={accounts} />
      <FormSection title="Resolución" className="gap-3 p-3">
        <ResolutionNoteField value={form.note} onChange={form.setNote} />
      </FormSection>
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        submitLabel="Resolver"
        onCancel={onClose}
      />
    </>
  )
}
