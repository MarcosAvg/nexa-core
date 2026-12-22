import { Plus } from 'lucide-react'

import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function UsersToolbar({
  canManage,
  search,
  onSearchChange,
  onNew,
}: {
  canManage: boolean
  search: string
  onSearchChange: (value: string) => void
  onNew: () => void
}) {
  return (
    <>
      <PageHeader
        title="Usuarios"
        description="Cuentas locales, rol asignado y alcance de gestión."
        actions={
          canManage ? (
            <Button type="button" className="min-h-11" onClick={onNew}>
              <Plus aria-hidden="true" />
              Nueva cuenta
            </Button>
          ) : undefined
        }
      />
      <div className="max-w-sm">
        <Input
          type="search"
          aria-label="Buscar cuentas"
          placeholder="Buscar por nombre o correo…"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>
    </>
  )
}
