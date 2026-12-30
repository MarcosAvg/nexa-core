import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { ResolutionNoteField } from '@/components/shared/resolution-note-field'
import {
  PersonAccessSelector,
  PersonnelAccountSection,
  PersonnelFields,
} from '@/features/personnel'
import {
  creationInitialValues,
  initialAccessFromRequest,
  useCreationResolve,
} from '../hooks/use-creation-resolve'
import type { TicketDetail } from '../schemas'
import { TicketCreationAdjustments } from './ticket-creation-adjustments'
import { TicketCreationDuplicateReview } from './ticket-creation-duplicates'
import { CreationMediaSection } from './ticket-creation-media'

function CreationAccessSection({
  form,
}: {
  form: ReturnType<typeof useCreationResolve>
}) {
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

function CreationAccountSection({
  form,
}: {
  form: ReturnType<typeof useCreationResolve>
}) {
  return (
    <PersonnelAccountSection
      register={form.register}
      accounts={form.options.accounts}
    />
  )
}

function CreationAdjustments({
  ticket,
  form,
}: {
  ticket: TicketDetail
  form: ReturnType<typeof useCreationResolve>
}) {
  return (
    <TicketCreationAdjustments
      requestData={ticket.requestData}
      control={form.control}
      getValues={form.getValues}
      units={form.options.units}
      nodes={form.options.nodes}
      accounts={form.options.accounts}
      schedules={form.options.schedules}
      access={form.access}
      accessOptions={form.accessOptions.data}
      onReset={() => {
        form.reset(creationInitialValues(ticket.requestData))
        form.media.updateAccess(initialAccessFromRequest(ticket.requestData))
        form.media.reset()
      }}
    />
  )
}

function CreationResolveBody({
  ticket,
  form,
  onClose,
}: {
  ticket: TicketDetail
  form: ReturnType<typeof useCreationResolve>
  onClose: () => void
}) {
  return (
    <>
      {form.options.error ? <ErrorAlert error={form.options.error} /> : null}
      <TicketCreationDuplicateReview
        firstName={form.firstName}
        lastName={form.lastName}
        units={form.options.units}
        nodes={form.options.nodes}
      />
      <CreationAdjustments ticket={ticket} form={form} />
      <PersonnelFields
        register={form.register}
        errors={form.errors}
        control={form.control}
        getValues={form.getValues}
        setValue={form.setValue}
        units={form.options.units}
        buildings={form.buildings}
        floors={form.floors}
        schedules={form.options.schedules}
      />
      <CreationAccessSection form={form} />
      <CreationMediaSection
        ticketId={ticket.id}
        requirements={form.requirements}
        personName={form.personName}
        canManageMedia={form.canManageMedia}
        onAssignmentChange={form.media.setAssignment}
        onRemoveFloors={form.media.clearType}
      />
      <CreationAccountSection form={form} />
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

export function TicketCreationResolve({
  ticket,
  onClose,
}: {
  ticket: TicketDetail
  onClose: () => void
}) {
  const form = useCreationResolve(ticket, onClose)
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={form.submit}>
      <CreationResolveBody ticket={ticket} form={form} onClose={onClose} />
    </form>
  )
}
