import { Button } from '@/components/ui/button'

const VIEWS = [
  { id: 'inventory', label: 'Inventario' },
  { id: 'pending', label: 'Por entregar' },
] as const

export function MediaViewTabs({
  view,
  onChange,
}: {
  view: 'inventory' | 'pending'
  onChange: (view: 'inventory' | 'pending') => void
}) {
  return (
    <div role="tablist" aria-label="Vistas de medios" className="flex gap-2">
      {VIEWS.map((item) => (
        <Button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={view === item.id}
          variant={view === item.id ? 'default' : 'outline'}
          className="min-h-11"
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </Button>
      ))}
    </div>
  )
}
