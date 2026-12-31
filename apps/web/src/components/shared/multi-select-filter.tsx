import { ChevronDownIcon, SearchIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { filterOptions } from '@/components/shared/filter-options'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export type MultiSelectOption<T extends string = string> = {
  value: T
  label: string
}

function summaryText<T extends string>(
  label: string,
  placeholder: string,
  values: T[],
  options: MultiSelectOption<T>[],
): string {
  if (values.length === 0) return placeholder
  if (values.length === 1) {
    return options.find((item) => item.value === values[0])?.label ?? label
  }
  return `${label}: ${values.length}`
}

function OptionSearch({
  label,
  query,
  onQueryChange,
}: {
  label: string
  query: string
  onQueryChange: (query: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    inputRef.current?.focus()
  }, [])
  return (
    <div className="relative">
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        ref={inputRef}
        type="search"
        aria-label={`Buscar en ${label}`}
        placeholder="Buscar…"
        value={query}
        className="min-h-10 pl-8 text-sm"
        onChange={(event) => onQueryChange(event.target.value)}
      />
    </div>
  )
}

function OptionList<T extends string>({
  label,
  values,
  options,
  onChange,
}: {
  label: string
  values: T[]
  options: MultiSelectOption<T>[]
  onChange: (values: T[]) => void
}) {
  const [query, setQuery] = useState('')
  const visible = filterOptions(options, query)
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <OptionSearch label={label} query={query} onQueryChange={setQuery} />
      <div className="max-h-64 overflow-y-auto">
        {visible.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">
            Sin resultados
          </p>
        ) : (
          visible.map((option) => (
            <label
              key={option.value}
              className="flex min-h-10 cursor-pointer items-center gap-2 rounded px-2 text-sm hover:bg-accent"
            >
              <Checkbox
                checked={values.includes(option.value)}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...values, option.value]
                      : values.filter((item) => item !== option.value),
                  )
                }
              />
              <span>{option.label}</span>
            </label>
          ))
        )}
      </div>
    </div>
  )
}

export function MultiSelectFilter<T extends string>({
  label,
  placeholder,
  values,
  options,
  onChange,
  disabled,
  className,
}: {
  label: string
  placeholder: string
  values: T[]
  options: MultiSelectOption<T>[]
  onChange: (values: T[]) => void
  disabled?: boolean
  className?: string
}) {
  const summary = summaryText(label, placeholder, values, options)
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={label}
          title={summary}
          disabled={disabled}
          className={cn(
            'min-h-11 w-full justify-between gap-2 px-2 font-normal',
            className,
          )}
        >
          <span className="truncate">{summary}</span>
          <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-2">
        <OptionList
          label={label}
          values={values}
          options={options}
          onChange={onChange}
        />
      </PopoverContent>
    </Popover>
  )
}
