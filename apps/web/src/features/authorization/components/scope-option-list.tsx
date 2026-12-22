import { Checkbox } from '@/components/ui/checkbox'
import type { FlatScopeNode } from '../domain/scope-options'
import type { ScopeEntry } from '../schemas'

export function ScopeOptionList({
  title,
  options,
  selected,
  kind,
  onToggle,
}: {
  title: string
  options: FlatScopeNode[]
  selected: Set<string>
  kind: ScopeEntry['kind']
  onToggle: (kind: ScopeEntry['kind'], id: string, checked: boolean) => void
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="text-sm font-medium">{title}</legend>
      <div className="max-h-64 overflow-y-auto rounded-lg border p-2">
        {options.length === 0 ? (
          <p className="p-2 text-sm text-muted-foreground">Sin resultados</p>
        ) : (
          options.map((option) => {
            const inputId = `scope-${kind}-${option.id}`
            return (
              <div
                key={option.id}
                style={{
                  paddingLeft: `${Math.min(option.depth, 5) * 16 + 4}px`,
                }}
                className="flex min-h-11 items-center gap-2 rounded-md pr-2 text-sm hover:bg-muted/50"
              >
                <Checkbox
                  id={inputId}
                  checked={selected.has(option.id)}
                  onChange={(event) =>
                    onToggle(kind, option.id, event.target.checked)
                  }
                />
                <label htmlFor={inputId} className="flex min-w-0 flex-col">
                  <span className="truncate">{option.name}</span>
                  {option.detail ? (
                    <span className="truncate text-xs text-muted-foreground">
                      {option.detail}
                    </span>
                  ) : null}
                </label>
              </div>
            )
          })
        )}
      </div>
    </fieldset>
  )
}
