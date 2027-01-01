import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Controller, useForm, type Control } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { FormActions } from '@/components/shared/form-actions'
import { FormField } from '@/components/shared/form-field'
import { Modal } from '@/components/shared/modal'
import { Checkbox } from '@/components/ui/checkbox'
import { createSchedule, updateSchedule } from '../api/structure-api'
import type { Schedule } from '../schemas'

export const SCHEDULE_DAY_LABELS: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
}

const scheduleFormSchema = z.object({
  name: z.string().trim().min(1, 'Ingresa el nombre').max(160),
  days: z
    .array(z.number().int().min(1).max(7))
    .min(1, 'Selecciona al menos un día'),
})

type FormValues = z.infer<typeof scheduleFormSchema>

function ScheduleDaysField({ control }: { control: Control<FormValues> }) {
  return (
    <Controller
      control={control}
      name="days"
      render={({ field, fieldState }) => (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Días laborables</legend>
          <div className="grid grid-cols-2 gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const inputId = `schedule-day-${day}`
              return (
                <div
                  key={day}
                  className="flex min-h-11 items-center gap-2 rounded-md border px-3"
                >
                  <Checkbox
                    id={inputId}
                    checked={field.value.includes(day)}
                    onChange={(event) => {
                      field.onChange(
                        event.target.checked
                          ? [...field.value, day].sort((a, b) => a - b)
                          : field.value.filter((value) => value !== day),
                      )
                    }}
                  />
                  <label htmlFor={inputId} className="text-sm">
                    {SCHEDULE_DAY_LABELS[day]}
                  </label>
                </div>
              )
            })}
          </div>
          {fieldState.error ? (
            <p className="text-xs text-destructive">
              {fieldState.error.message}
            </p>
          ) : null}
        </fieldset>
      )}
    />
  )
}

function useSaveSchedule(
  item: Schedule | null,
  onSaved: () => Promise<void>,
  onClose: () => void,
) {
  return useMutation({
    mutationFn: (values: FormValues) =>
      item ? updateSchedule(item.id, values) : createSchedule(values),
    onSuccess: async () => {
      await onSaved()
      toast.success(item ? 'Horario actualizado' : 'Horario creado')
      onClose()
    },
  })
}

export function ScheduleForm({
  item,
  onSaved,
  onClose,
}: {
  item: Schedule | null
  onSaved: () => Promise<void>
  onClose: () => void
}) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(scheduleFormSchema),
    defaultValues: {
      name: item?.name ?? '',
      days: item?.days ?? [],
    },
  })
  const mutation = useSaveSchedule(item, onSaved, onClose)
  return (
    <Modal
      open
      onClose={onClose}
      title={item ? 'Editar horario' : 'Nuevo horario'}
      description="Elige los días de la semana en que aplica este horario."
      className="max-w-xl"
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
      >
        <FormField
          id="schedule-name"
          label="Nombre del horario"
          placeholder="Ej. Lunes a viernes"
          error={errors.name?.message}
          {...register('name')}
        />
        <ScheduleDaysField control={control} />
        <FormActions
          error={mutation.error}
          isPending={mutation.isPending}
          submitLabel={item ? 'Actualizar' : 'Guardar'}
          onCancel={onClose}
        />
      </form>
    </Modal>
  )
}
