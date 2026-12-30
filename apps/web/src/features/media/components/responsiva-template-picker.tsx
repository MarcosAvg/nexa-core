import { Select } from '@/components/ui/select'

export function ResponsivaTemplatePicker({
  templates,
  value,
  onChange,
}: {
  templates: Array<{ id: string; name: string; version: number }>
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="responsiva-template" className="text-sm font-medium">
        Plantilla
      </label>
      <Select
        id="responsiva-template"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Selecciona una plantilla</option>
        {templates.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name} · v{item.version}
          </option>
        ))}
      </Select>
    </div>
  )
}
