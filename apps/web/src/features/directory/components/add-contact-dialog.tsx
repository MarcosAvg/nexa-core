import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ButtonGrid } from '@/components/shared/button-grid'
import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  fetchPersonnel,
  personnelSearchSchema,
  type Personnel,
} from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { directoryKeys } from '@/lib/query-keys'
import { useDebouncedValue } from '@/lib/use-debounced-value'

import { addDirectoryContact } from '../api/directory-api'
import { contactFullName } from '../domain/contact'
import { ContactSearchResults } from './contact-search-results'

function useAddContactForm(onClose: () => void) {
  const [term, setTerm] = useState('')
  const [selected, setSelected] = useState<Personnel | null>(null)
  const debounced = useDebouncedValue(term.trim(), 300)
  const queryClient = useQueryClient()
  const peopleQuery = useQuery({
    queryKey: ['directory', 'person-search', debounced],
    queryFn: () =>
      fetchPersonnel(
        personnelSearchSchema.parse({ page: 1, search: debounced }),
      ),
    enabled: debounced.length > 0,
  })
  const mutation = useMutation({
    mutationFn: addDirectoryContact,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: directoryKeys.root })
      toast.success('Contacto agregado')
      onClose()
    },
  })
  const changeTerm = (value: string) => {
    setTerm(value)
    setSelected(null)
  }
  const submit = () => {
    if (selected) mutation.mutate(selected.id)
  }
  return {
    term,
    changeTerm,
    selected,
    setSelected,
    debounced,
    peopleQuery,
    mutation,
    submit,
  }
}

type AddContactFormState = ReturnType<typeof useAddContactForm>

function AddContactSearchInput({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="relative">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label="Buscar persona"
        placeholder="Buscar nombre, correo o teléfono…"
        value={value}
        className="pl-9"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

function AddContactFooter({
  disabled,
  pending,
  onClose,
  onSubmit,
}: {
  disabled: boolean
  pending: boolean
  onClose: () => void
  onSubmit: () => void
}) {
  return (
    <ModalFooter>
      <ButtonGrid columns={2} className="w-full lg:justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={onClose}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={disabled || pending}
          onClick={onSubmit}
        >
          {pending ? 'Agregando…' : 'Agregar'}
        </Button>
      </ButtonGrid>
    </ModalFooter>
  )
}

function AddContactForm({
  form,
  existingPersonIds,
  units,
  nodes,
  onClose,
}: {
  form: AddContactFormState
  existingPersonIds: ReadonlySet<string>
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onClose: () => void
}) {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        form.submit()
      }}
    >
      <AddContactSearchInput value={form.term} onChange={form.changeTerm} />
      <ContactSearchResults
        debounced={form.debounced}
        isLoading={form.peopleQuery.isLoading}
        error={form.peopleQuery.error}
        people={form.peopleQuery.data?.items ?? []}
        existingPersonIds={existingPersonIds}
        units={units}
        nodes={nodes}
        selectedPersonId={form.selected?.id ?? ''}
        onSelect={form.setSelected}
      />
      {form.selected ? (
        <p className="rounded-lg border bg-muted/40 p-2.5 text-xs">
          Seleccionada: <strong>{contactFullName(form.selected)}</strong>
        </p>
      ) : null}
      {form.mutation.error ? <ErrorAlert error={form.mutation.error} /> : null}
      <AddContactFooter
        disabled={!form.selected}
        pending={form.mutation.isPending}
        onClose={onClose}
        onSubmit={form.submit}
      />
    </form>
  )
}

export function AddContactDialog({
  existingPersonIds,
  units,
  nodes,
  onClose,
}: {
  existingPersonIds: ReadonlySet<string>
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onClose: () => void
}) {
  const form = useAddContactForm(onClose)
  return (
    <Modal open onClose={onClose} title="Agregar contacto">
      <AddContactForm
        form={form}
        existingPersonIds={existingPersonIds}
        units={units}
        nodes={nodes}
        onClose={onClose}
      />
    </Modal>
  )
}
