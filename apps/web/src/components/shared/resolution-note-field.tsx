import { Textarea } from '@/components/ui/textarea'

export function ResolutionNoteField({
  value,
  onChange,
  id = 'ticket-resolution-note',
}: {
  value: string
  onChange: (value: string) => void
  id?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        Nota de resolución (opcional)
      </label>
      <Textarea
        id={id}
        maxLength={1000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
