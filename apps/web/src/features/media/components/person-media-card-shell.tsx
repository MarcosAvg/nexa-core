import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'

import { PanelSection } from '@/components/shared/panel-kit'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

function AssignButton({
  canAssign,
  onAssign,
  canRequest,
  onRequest,
}: {
  canAssign: boolean
  onAssign: () => void
  canRequest: boolean
  onRequest: () => void
}) {
  if (!canAssign && !canRequest) return null
  return (
    <Button
      type="button"
      size="sm"
      className="min-h-11"
      onClick={canAssign ? onAssign : onRequest}
    >
      <Plus aria-hidden="true" />
      {canAssign ? 'Asignar medio' : 'Solicitar medio'}
    </Button>
  )
}

export function PersonMediaCardShell({
  embedded,
  count,
  canAssign,
  onAssign,
  canRequest,
  onRequest,
  children,
}: {
  embedded: boolean
  count: number
  canAssign: boolean
  onAssign: () => void
  canRequest: boolean
  onRequest: () => void
  children: ReactNode
}) {
  const title = `Medios asignados${count > 0 ? ` (${count})` : ''}`
  const action = (
    <AssignButton
      canAssign={canAssign}
      onAssign={onAssign}
      canRequest={canRequest}
      onRequest={onRequest}
    />
  )
  if (embedded) {
    return (
      <PanelSection title={title} framed={false} action={action}>
        {children}
      </PanelSection>
    )
  }
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>
            Programación, responsiva, entrega y devolución del medio.
          </CardDescription>
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}
