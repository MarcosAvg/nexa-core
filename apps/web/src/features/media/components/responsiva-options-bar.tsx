import { SlidersHorizontal } from 'lucide-react'

import { Button } from '@/components/ui/button'

export function ResponsivaOptionsBar({
  summary,
  optionsOpen,
  onToggle,
}: {
  summary: string
  optionsOpen: boolean
  onToggle: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">{summary}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        aria-expanded={optionsOpen}
        aria-controls="responsiva-options"
        onClick={onToggle}
      >
        <SlidersHorizontal aria-hidden="true" />
        Opciones
      </Button>
    </div>
  )
}
