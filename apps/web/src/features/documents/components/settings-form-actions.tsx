import { Button } from '@/components/ui/button'

export function SettingsFormActions({
  canManage,
  isPending,
}: {
  canManage: boolean
  isPending: boolean
}) {
  if (!canManage) return null
  return (
    <div className="flex justify-end">
      <Button type="submit" className="min-h-11" disabled={isPending}>
        {isPending ? 'Guardando…' : 'Guardar cambios'}
      </Button>
    </div>
  )
}
