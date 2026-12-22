import { ErrorAlert } from '@/components/shared/error-alert'
import { ButtonGrid } from '@/components/shared/button-grid'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import type { Personnel } from '@/features/personnel'
import { useAssignToPerson } from '../hooks/use-media-assignment'
import { LookupFeedback } from './media-assign-feedback'
import {
  AvailableMediaResults,
  FolioSearchInput,
  MediaTypeCards,
  SelectedMediaCard,
} from './media-assign-parts'

type AssignState = ReturnType<typeof useAssignToPerson>

function AssignFooter({
  label,
  disabled,
  pending,
  onCancel,
  onConfirm,
}: {
  label: string
  disabled: boolean
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 rounded-b-xl border-t bg-card/95 p-3 backdrop-blur">
      <ButtonGrid columns={2} className="lg:justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onCancel}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={disabled || pending}
          onClick={onConfirm}
        >
          {pending ? 'Guardando…' : label}
        </Button>
      </ButtonGrid>
    </div>
  )
}

function CreateConfirmation({
  identifier,
  typeName,
  personName,
}: {
  identifier: string
  typeName: string
  personName: string
}) {
  return (
    <div
      role="status"
      className="rounded-lg border border-warning/30 bg-warning/15 p-2.5 text-xs text-warning-foreground"
    >
      <p className="font-semibold">Confirmar creación</p>
      <p>
        Se creará el folio <strong>{identifier}</strong> como {typeName} y se
        asignará a {personName}.
      </p>
    </div>
  )
}

function FolioPanel({
  state,
  person,
  personName,
  typeName,
}: {
  state: AssignState
  person: Personnel
  personName: string
  typeName: string
}) {
  return (
    <FormSection title="Folio" className="gap-3 p-3">
      <FolioSearchInput value={state.search} onChange={state.changeSearch} />
      <LookupFeedback
        search={state.trimmed}
        loading={state.checking}
        exact={state.exact}
        typeId={state.typeId}
        typeName={typeName}
        canCreate={state.canCreate}
      />
      {state.selection ? (
        <SelectedMediaCard option={state.selection} person={person} />
      ) : null}
      {state.confirmCreate && !state.selection ? (
        <CreateConfirmation
          identifier={state.trimmed}
          typeName={typeName}
          personName={personName}
        />
      ) : null}
    </FormSection>
  )
}

function AssignTop({
  state,
  person,
  personName,
  typeName,
}: {
  state: AssignState
  person: Personnel
  personName: string
  typeName: string
}) {
  return (
    <>
      {state.typesError ? <ErrorAlert error={state.typesError} /> : null}
      {state.types.length > 0 ? (
        <MediaTypeCards
          types={state.types}
          value={state.typeId}
          onChange={state.changeType}
        />
      ) : null}
      {state.typeId ? (
        <FolioPanel
          state={state}
          person={person}
          personName={personName}
          typeName={typeName}
        />
      ) : (
        <p className="text-xs text-muted-foreground">
          Selecciona un tipo de medio para buscar o ver los disponibles.
        </p>
      )}
    </>
  )
}

function availableView(available: AssignState['available']) {
  const data = available.data
  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? 1,
    pageSize: data?.pageSize ?? 10,
  }
}

function AssignBottom({
  state,
  onClose,
}: {
  state: AssignState
  onClose: () => void
}) {
  const view = availableView(state.available)
  return (
    <>
      {state.typeId ? (
        <AvailableMediaResults
          items={view.items}
          total={view.total}
          page={view.page}
          pageSize={view.pageSize}
          loading={state.available.isFetching}
          error={state.available.error}
          selectedId={state.selection?.id ?? ''}
          onSelect={state.selectOption}
          onPageChange={state.setPage}
        />
      ) : null}
      {state.mutation.error ? (
        <ErrorAlert error={state.mutation.error} />
      ) : null}
      <AssignFooter
        label={state.label}
        disabled={!state.typeId || (!state.selection && !state.canCreate)}
        pending={state.mutation.isPending}
        onCancel={onClose}
        onConfirm={state.submit}
      />
    </>
  )
}

export function AssignToPersonDialog({
  personId,
  person,
  onClose,
}: {
  personId: string
  person: Personnel
  onClose: () => void
}) {
  const state = useAssignToPerson(personId, onClose)
  const personName = `${person.firstName} ${person.lastName}`
  const typeName = state.type?.name ?? 'el tipo seleccionado'
  return (
    <Modal
      open
      onClose={onClose}
      title="Asignar medio"
      description={`Busca un folio disponible o crea uno nuevo para ${personName}.`}
      className="max-w-xl"
      fullScreenOnMobile
    >
      <div className="flex flex-col gap-3">
        <AssignTop
          state={state}
          person={person}
          personName={personName}
          typeName={typeName}
        />
        <AssignBottom state={state} onClose={onClose} />
      </div>
    </Modal>
  )
}
