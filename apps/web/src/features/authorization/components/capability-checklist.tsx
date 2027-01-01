import type { Capability } from '@/features/auth'
import { Checkbox } from '@/components/ui/checkbox'
import { CAPABILITY_COPY } from '../capability-copy'
import type { CapabilityDto } from '../schemas'

export function CapabilityChecklist({
  capabilities,
  selected,
  onChange,
}: {
  capabilities: CapabilityDto[]
  selected: Capability[]
  onChange: (codes: Capability[]) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">Capacidades</legend>
      <div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
        {capabilities.map((capability) => {
          const inputId = `cap-${capability.code}`
          const checked = selected.includes(capability.code)
          return (
            <div
              key={capability.code}
              className="flex min-h-11 items-start gap-2 rounded-md p-1 text-sm hover:bg-muted/50"
            >
              <Checkbox
                id={inputId}
                checked={checked}
                onChange={(event) => {
                  if (event.target.checked) {
                    onChange([...selected, capability.code])
                  } else {
                    onChange(
                      selected.filter((code) => code !== capability.code),
                    )
                  }
                }}
              />
              <label htmlFor={inputId} className="flex min-w-0 flex-col">
                <span className="font-medium">
                  {CAPABILITY_COPY[capability.code].label}
                </span>
                <span className="text-xs text-muted-foreground">
                  {CAPABILITY_COPY[capability.code].description}
                </span>
              </label>
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
