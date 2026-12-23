import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'

import { useConfirmAction } from '@/components/shared/use-confirm-action'
import type { Personnel } from '@/features/personnel'
import type { AvailableMediaOption } from '../api/media-api'
import { assignActionLabel } from '../domain/assign-selection'
import type { Media, MediaType } from '../schemas'
import {
  useMediaDialogData,
  useMediaDialogMutation,
  type MediaDialogMode,
} from './use-media-dialog'

const schema = z.object({
  mediaTypeId: z.string().uuid('Selecciona un tipo de medio'),
  identifier: z.string().trim().max(200),
})

export type MediaDialogValues = z.infer<typeof schema>

export type MediaDialogProps =
  | {
      mode: Exclude<MediaDialogMode, 'assign'>
      item?: Media | null
      types: MediaType[]
      person?: never
      onClose: () => void
    }
  | {
      mode: 'assign'
      item?: never
      types?: never
      person: Personnel
      onClose: () => void
    }

function initialValues(
  mode: MediaDialogMode,
  item: Media | null,
  types: MediaType[],
): MediaDialogValues {
  if (item) {
    return { mediaTypeId: item.mediaTypeId, identifier: item.identifier ?? '' }
  }
  if (mode === 'assign') return { mediaTypeId: '', identifier: '' }
  return {
    mediaTypeId: types.find((type) => type.isActive)?.id ?? '',
    identifier: '',
  }
}

function dialogTypes(
  mode: MediaDialogMode,
  fetched: MediaType[],
  provided: MediaType[],
  item: Media | null,
) {
  if (mode === 'assign') return fetched
  return provided.filter(
    (type) => type.isActive || type.id === item?.mediaTypeId,
  )
}

function dialogDisabled(
  mode: MediaDialogMode,
  typeId: string,
  selection: AvailableMediaOption | null,
  data: ReturnType<typeof useMediaDialogData>,
) {
  if (mode === 'assign') {
    return !typeId || (!selection && !data.canCreate)
  }
  return !typeId || data.checking || Boolean(data.duplicate)
}

function dialogSubmitLabel(
  mode: MediaDialogMode,
  selection: AvailableMediaOption | null,
  data: ReturnType<typeof useMediaDialogData>,
  confirmCreate: boolean,
) {
  if (mode === 'create') return 'Crear medio'
  if (mode === 'edit') return 'Guardar'
  return assignActionLabel(selection !== null, data.canCreate, confirmCreate)
}

function inventoryAction(
  mode: Exclude<MediaDialogMode, 'assign'>,
  item: Media | null,
  values: MediaDialogValues,
  identifier: string,
) {
  const payload = {
    mediaTypeId: values.mediaTypeId,
    identifier: identifier || null,
  }
  return mode === 'edit' && item
    ? { kind: 'update' as const, id: item.id, ...payload }
    : { kind: 'create' as const, ...payload }
}

function dialogTitle(mode: MediaDialogMode) {
  if (mode === 'assign') return 'Asignar medio'
  return mode === 'edit' ? 'Editar medio' : 'Nuevo medio'
}

function dialogDescription(props: MediaDialogProps) {
  if (props.mode === 'assign') {
    return `Busca un folio disponible o crea uno nuevo para ${props.person.firstName} ${props.person.lastName}.`
  }
  return props.mode === 'edit'
    ? 'Actualiza los datos del medio.'
    : 'Registra un nuevo medio en el inventario.'
}

function useDialogFormState(props: MediaDialogProps) {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<AvailableMediaOption | null>(null)
  const [confirmCreate, setConfirmCreate] = useState(false)
  const item = props.mode === 'assign' ? null : (props.item ?? null)
  const providedTypes = props.mode === 'assign' ? [] : props.types
  const form = useForm<MediaDialogValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(props.mode, item, providedTypes),
  })
  const mediaTypeId =
    useWatch({ control: form.control, name: 'mediaTypeId' }) ?? ''
  const identifier =
    useWatch({ control: form.control, name: 'identifier' }) ?? ''
  const resetSearch = () => {
    setSelected(null)
    setPage(1)
    setConfirmCreate(false)
  }
  const changeType = (value: string) => {
    form.setValue('mediaTypeId', value, {
      shouldDirty: true,
      shouldValidate: true,
    })
    if (props.mode === 'assign') {
      form.setValue('identifier', '', { shouldDirty: true })
    }
    resetSearch()
  }
  const selectOption = (option: AvailableMediaOption) => {
    setSelected(option)
    form.setValue('identifier', option.identifier ?? '', {
      shouldDirty: true,
    })
    setConfirmCreate(false)
  }
  const clearSelection = () => {
    form.setValue('identifier', '', { shouldDirty: true })
    resetSearch()
  }
  return {
    item,
    providedTypes,
    form,
    mediaTypeId,
    identifier,
    page,
    setPage,
    selected,
    confirmCreate,
    setConfirmCreate,
    resetSearch,
    changeType,
    selectOption,
    clearSelection,
  }
}

type DialogFormState = ReturnType<typeof useDialogFormState>

function runSubmit(input: {
  props: MediaDialogProps
  state: DialogFormState
  data: ReturnType<typeof useMediaDialogData>
  mutation: ReturnType<typeof useMediaDialogMutation>
  selection: AvailableMediaOption | null
  values: MediaDialogValues
  confirm: ReturnType<typeof useConfirmAction>
}) {
  const { props, state, data, mutation, selection, values, confirm } = input
  if (props.mode === 'assign') {
    const personName = `${props.person.firstName} ${props.person.lastName}`
    if (selection) {
      confirm.ask({
        title: 'Asignar medio',
        message: `Se asignará ${selection.label} a ${personName}.`,
        confirmLabel: 'Asignar',
        tone: 'default',
        onConfirm: () =>
          mutation.mutate({
            kind: 'assign',
            mediaId: selection.id,
            personId: props.person.id,
          }),
      })
      return
    }
    if (!data.canCreate || !state.mediaTypeId) return
    if (!state.confirmCreate) {
      state.setConfirmCreate(true)
      return
    }
    confirm.ask({
      title: 'Crear y asignar medio',
      message: `Se creará el folio ${data.trimmed || 'sin folio'} y se asignará a ${personName}.`,
      confirmLabel: 'Crear y asignar',
      tone: 'default',
      onConfirm: () =>
        mutation.mutate({
          kind: 'create-and-assign',
          mediaTypeId: state.mediaTypeId,
          identifier: data.trimmed,
          personId: props.person.id,
        }),
    })
    return
  }
  mutation.mutate(inventoryAction(props.mode, state.item, values, data.trimmed))
}

export function useMediaDialogController(props: MediaDialogProps) {
  const state = useDialogFormState(props)
  const data = useMediaDialogData({
    mode: props.mode,
    typeId: state.mediaTypeId,
    identifier: state.identifier,
    page: state.page,
    item: state.item,
  })
  const mutation = useMediaDialogMutation(props.onClose)
  const confirm = useConfirmAction()
  const types = dialogTypes(
    props.mode,
    data.types,
    state.providedTypes,
    state.item,
  )
  const type = types.find((option) => option.id === state.mediaTypeId)
  const selection =
    props.mode === 'assign' ? (state.selected ?? data.exactOption) : null
  const submit = state.form.handleSubmit((values) =>
    runSubmit({ props, state, data, mutation, selection, values, confirm }),
  )
  return {
    confirmDialog: confirm.dialog,
    mode: props.mode,
    person: props.mode === 'assign' ? props.person : null,
    item: state.item,
    form: state.form,
    data,
    mutation,
    mediaTypeId: state.mediaTypeId,
    types,
    type,
    selection,
    confirmCreate: state.confirmCreate,
    page: state.page,
    setPage: state.setPage,
    resetSearch: state.resetSearch,
    changeType: state.changeType,
    selectOption: state.selectOption,
    clearSelection: state.clearSelection,
    submit,
    disabled: dialogDisabled(props.mode, state.mediaTypeId, selection, data),
    submitLabel: dialogSubmitLabel(
      props.mode,
      selection,
      data,
      state.confirmCreate,
    ),
    title: dialogTitle(props.mode),
    description: dialogDescription(props),
    onClose: props.onClose,
  }
}
