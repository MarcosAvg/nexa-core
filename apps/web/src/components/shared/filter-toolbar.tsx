import { useState, type ReactNode } from 'react'

import { FilterChips, type FilterChip } from '@/components/shared/filter-chips'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useMediaQuery } from '@/lib/use-media-query'
import { cn } from '@/lib/utils'

type ToolbarProps = {
  title: string
  search: ReactNode
  fields: ReactNode
  fieldsClassName?: string
  chips: FilterChip[]
  onClear: () => void
}

function DesktopToolbar({
  search,
  fields,
  fieldsClassName,
  chips,
  onClear,
}: ToolbarProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="w-80 shrink-0">{search}</div>
        <div className={cn('grid min-w-0 flex-1 gap-1.5', fieldsClassName)}>
          {fields}
        </div>
      </div>
      <FilterChips
        items={chips}
        removeLabel="Quitar filtro"
        clearLabel="Limpiar filtros"
        onClear={onClear}
      />
    </div>
  )
}

function MobileSheetFooter({
  onClear,
  onApply,
}: {
  onClear: () => void
  onApply: () => void
}) {
  return (
    <div className="flex shrink-0 gap-2 border-t px-4 pt-3 pb-[calc(0.75rem+var(--app-safe-bottom))]">
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 flex-1"
        onClick={onClear}
      >
        Limpiar
      </Button>
      <Button type="button" className="min-h-11 flex-1" onClick={onApply}>
        Aplicar
      </Button>
    </div>
  )
}

function MobileToolbar({
  title,
  search,
  fields,
  chips,
  onClear,
}: ToolbarProps) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">{search}</div>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 shrink-0"
          onClick={() => setOpen(true)}
        >
          Filtros{chips.length > 0 ? ` (${chips.length})` : ''}
        </Button>
      </div>
      <FilterChips
        items={chips}
        removeLabel="Quitar filtro"
        clearLabel="Limpiar filtros"
        onClear={onClear}
      />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          aria-describedby={undefined}
          className="inset-x-4 bottom-[calc(0.5rem+var(--app-safe-bottom))] max-h-[85dvh] overflow-hidden border border-sidebar-border p-0"
        >
          <SheetHeader className="shrink-0">
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
          <div className="grid min-h-0 grid-cols-1 gap-3 overflow-y-auto px-4 pb-4 sm:grid-cols-2">
            {fields}
          </div>
          <MobileSheetFooter
            onClear={() => {
              onClear()
              setOpen(false)
            }}
            onApply={() => setOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  )
}

export function FilterToolbar(props: ToolbarProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  return isDesktop ? (
    <DesktopToolbar {...props} />
  ) : (
    <MobileToolbar {...props} />
  )
}
