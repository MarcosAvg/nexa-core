import { Button } from '@/components/ui/button'

export type SettingsTabId =
  'instance' | 'qr-email' | 'responsiva-email' | 'usage'

const SETTINGS_TABS: Array<{ id: SettingsTabId; label: string }> = [
  { id: 'instance', label: 'Instancia' },
  { id: 'qr-email', label: 'Correo de pase' },
  { id: 'responsiva-email', label: 'Correo de responsiva' },
  { id: 'usage', label: 'Conteo de uso' },
]

export function SettingsTabs({
  tab,
  onChange,
}: {
  tab: SettingsTabId
  onChange: (tab: SettingsTabId) => void
}) {
  return (
    <div
      role="tablist"
      aria-label="Secciones de ajustes"
      className="flex flex-wrap gap-2"
    >
      {SETTINGS_TABS.map((item) => (
        <Button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={tab === item.id}
          size="sm"
          className="min-h-11"
          variant={tab === item.id ? 'default' : 'outline'}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </Button>
      ))}
    </div>
  )
}
