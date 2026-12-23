import { Controller } from 'react-hook-form'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Modal } from '@/components/shared/modal'
import { useMediaDialogController } from '../hooks/use-media-dialog-controller'
import {
  AvailableMediaResults,
  CreateAssignmentConfirmation,
  FolioSearchInput,
  MediaTypeCards,
  SelectedMediaCard,
} from './media-dialog-parts'
import { FolioFeedback } from './media-folio-feedback'

type Dialog = ReturnType<typeof useMediaDialogController>

function folioPlaceholder(mode: Dialog['mode']) {
  return mode === 'assign'
    ? 'Ingresa folio para buscar o crear…'
    : 'Ingresa el folio o identificador…'
}

function feedbackExact(mode: Dialog['mode'], data: Dialog['data']) {
  return mode === 'edit' ? data.duplicate : data.exact
}

function FolioSection({ dialog }: { dialog: Dialog }) {
  const { form, data, mode, type, selection, confirmCreate, person } = dialog
  const typeName = type?.name ?? 'el tipo seleccionado'
  const personName = person ? `${person.firstName} ${person.lastName}` : ''
  return (
    <FormSection title="Folio" className="gap-3 p-3">
      <Controller
        control={form.control}
        name="identifier"
        render={({ field, fieldState }) => (
          <FolioSearchInput
            value={field.value}
            error={fieldState.error?.message}
            placeholder={folioPlaceholder(mode)}
            onChange={(value) => {
              field.onChange(value)
              dialog.resetSearch()
            }}
          />
        )}
      />
      {mode === 'assign' && selection && person ? (
        <SelectedMediaCard
          option={selection}
          person={person}
          onClear={dialog.clearSelection}
        />
      ) : mode === 'assign' && confirmCreate ? (
        <CreateAssignmentConfirmation
          identifier={data.trimmed}
          typeName={typeName}
          personName={personName}
        />
      ) : (
        <FolioFeedback
          mode={mode}
          search={data.trimmed}
          loading={data.checking}
          checked={data.checked}
          exact={feedbackExact(mode, data)}
          typeName={typeName}
          canCreate={data.canCreate}
        />
      )}
    </FormSection>
  )
}

function availableView(available: Dialog['data']['available']) {
  const data = available.data
  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? 1,
    pageSize: data?.pageSize ?? 10,
  }
}

function AssignResultsSection({ dialog }: { dialog: Dialog }) {
  if (dialog.data.checking) return null
  const available = dialog.data.available
  const view = availableView(available)
  return (
    <AvailableMediaResults
      items={view.items}
      total={view.total}
      page={view.page}
      pageSize={view.pageSize}
      loading={available.isFetching}
      error={available.error}
      selectedId={dialog.selection?.id ?? ''}
      onSelect={dialog.selectOption}
      onPageChange={dialog.setPage}
    />
  )
}

export function MediaDialog(
  props: Parameters<typeof useMediaDialogController>[0],
) {
  const dialog = useMediaDialogController(props)
  const { mode, mediaTypeId, types, data, mutation } = dialog
  return (
    <>
      <Modal
        open
        onClose={dialog.onClose}
        title={dialog.title}
        description={dialog.description}
        className="max-w-xl"
        fullScreenOnMobile
      >
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={dialog.submit}
        >
          {data.typesError ? <ErrorAlert error={data.typesError} /> : null}
          {types.length > 0 ? (
            <MediaTypeCards
              types={types}
              value={mediaTypeId}
              allowDeselect={mode === 'assign'}
              onChange={dialog.changeType}
            />
          ) : null}
          {mode === 'assign' && !mediaTypeId ? (
            <p className="text-xs text-muted-foreground">
              Selecciona un tipo de medio para buscar o ver los disponibles.
            </p>
          ) : (
            <FolioSection dialog={dialog} />
          )}
          {mode === 'assign' &&
          mediaTypeId &&
          !dialog.selection &&
          !dialog.confirmCreate ? (
            <AssignResultsSection dialog={dialog} />
          ) : null}
          <FormActions
            error={mutation.error}
            isPending={mutation.isPending}
            disabled={dialog.disabled}
            submitLabel={dialog.submitLabel}
            onCancel={dialog.onClose}
          />
        </form>
      </Modal>
      {dialog.confirmDialog}
    </>
  )
}
