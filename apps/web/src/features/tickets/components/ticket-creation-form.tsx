import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { FormActions } from '@/components/shared/form-actions'
import { FormSection } from '@/components/shared/form-section'
import { Textarea } from '@/components/ui/textarea'
import {
  buildingOptions,
  floorsForBuilding,
  formValuesToPayload,
  PersonnelFields,
  personnelFormSchema,
  personnelInitialValues,
  type PersonnelFormValues,
} from '@/features/personnel'
import { createTicket } from '../api/tickets-api'
import { useTicketPersonnelOptions } from '../hooks/use-ticket-personnel-options'

function useCreationTicketForm(onClose: () => void) {
  const queryClient = useQueryClient()
  const options = useTicketPersonnelOptions()
  const [description, setDescription] = useState('')
  const {
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<PersonnelFormValues>({
    resolver: zodResolver(personnelFormSchema),
    defaultValues: personnelInitialValues(null),
  })
  const buildingId = useWatch({ control, name: 'buildingId' })
  const buildings = useMemo(
    () => buildingOptions(options.nodes),
    [options.nodes],
  )
  const floors = useMemo(
    () => floorsForBuilding(options.nodes, buildingId),
    [options.nodes, buildingId],
  )
  const mutation = useMutation({
    mutationFn: (values: PersonnelFormValues) =>
      createTicket({
        type: 'creation',
        description: description.trim() || null,
        requestData: { ...formValuesToPayload(values) },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
      toast.success('Tiquete de alta creado')
      onClose()
    },
  })
  return {
    options,
    description,
    setDescription,
    register,
    handleSubmit,
    control,
    getValues,
    setValue,
    errors,
    buildings,
    floors,
    mutation,
  }
}

export function TicketCreationForm({ onClose }: { onClose: () => void }) {
  const form = useCreationTicketForm(onClose)
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit((values) => form.mutation.mutate(values))}
    >
      {form.options.error ? <ErrorAlert error={form.options.error} /> : null}
      <FormSection title="Solicitud">
        <div className="flex flex-col gap-2">
          <label htmlFor="ticket-description" className="text-sm font-medium">
            Descripción (opcional)
          </label>
          <Textarea
            id="ticket-description"
            maxLength={4000}
            value={form.description}
            onChange={(event) => form.setDescription(event.target.value)}
          />
        </div>
      </FormSection>
      <PersonnelFields
        register={form.register}
        errors={form.errors}
        control={form.control}
        getValues={form.getValues}
        setValue={form.setValue}
        units={form.options.units}
        buildings={form.buildings}
        floors={form.floors}
        accounts={form.options.accounts}
        schedules={form.options.schedules}
      />
      <FormActions
        error={form.mutation.error}
        isPending={form.mutation.isPending}
        submitLabel="Crear tiquete"
        onCancel={onClose}
      />
    </form>
  )
}
