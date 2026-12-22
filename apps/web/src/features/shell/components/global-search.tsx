import { Link } from '@tanstack/react-router'
import { SearchIcon } from 'lucide-react'
import { useState } from 'react'

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/features/auth'
import { searchNavItems } from '../navigation'

function SearchResults({
  items,
  onSelect,
}: {
  items: ReturnType<typeof searchNavItems>
  onSelect: () => void
}) {
  if (items.length === 0) {
    return (
      <p
        role="status"
        className="px-2 py-6 text-center text-sm text-muted-foreground"
      >
        Sin módulos que coincidan.
      </p>
    )
  }
  return (
    <>
      {items.map((item) => {
        const Icon = item.icon
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onSelect}
            className="flex min-h-11 items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>{item.label}</span>
          </Link>
        )
      })}
    </>
  )
}

export function GlobalSearch({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [term, setTerm] = useState('')
  const { can } = useAuth()
  const items = searchNavItems(can, term)

  function handleOpenChange(next: boolean) {
    if (!next) setTerm('')
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[85svh] flex-col gap-0 overflow-hidden p-0 max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-svh max-sm:max-h-svh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none"
      >
        <DialogTitle className="sr-only">Buscar módulos</DialogTitle>
        <div className="flex h-14 shrink-0 items-center gap-2 border-b pr-12 pl-4">
          <SearchIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Buscar módulos…"
            aria-label="Buscar módulos"
            autoComplete="off"
            className="h-11 border-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
        </div>
        <div className="max-h-80 min-h-0 flex-1 overflow-y-auto p-2 max-sm:max-h-none">
          <SearchResults
            items={items}
            onSelect={() => handleOpenChange(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
