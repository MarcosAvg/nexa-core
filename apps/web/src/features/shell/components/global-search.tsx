import { SearchIcon } from 'lucide-react'
import { useState } from 'react'

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/features/auth'
import { useDetailPanel } from '@/lib/detail-panel'
import { useDebouncedValue } from '@/lib/use-debounced-value'

import { useGlobalSearch } from '../hooks/use-global-search'
import { searchNavItems } from '../navigation'
import { GlobalSearchSections } from './global-search-sections'

function SearchField({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-2 border-b pr-12 pl-4">
      <SearchIcon
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground"
      />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Buscar módulos, personal o medios…"
        aria-label="Buscar módulos, personal o medios"
        autoComplete="off"
        className="h-11 border-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
      />
    </div>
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
  const { openPerson, openMedia } = useDetailPanel()
  const debouncedTerm = useDebouncedValue(term.trim(), 300)
  const search = useGlobalSearch(debouncedTerm, open)
  const modules = searchNavItems(can, term)

  function close() {
    setTerm('')
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
    >
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[85svh] flex-col gap-0 overflow-hidden p-0 max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-svh max-sm:max-h-svh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none"
      >
        <DialogTitle className="sr-only">Buscar en Nexa</DialogTitle>
        <SearchField value={term} onChange={setTerm} />
        <div className="max-h-80 min-h-0 flex-1 overflow-y-auto p-2 max-sm:max-h-none">
          <GlobalSearchSections
            modules={modules}
            personnel={search.personnel}
            media={search.media}
            loading={search.isLoading}
            error={search.error}
            term={term}
            onSelectModule={close}
            onPerson={(id) => {
              openPerson(id)
              close()
            }}
            onMedia={(id) => {
              openMedia(id)
              close()
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
