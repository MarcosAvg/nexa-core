import { useState } from 'react'

import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/features/auth'
import type { LocationNode } from '@/features/structure'
import type { Personnel } from '../schemas'
import { PersonAccessDialog } from './person-access-dialog'

function NodeNames({
  ids,
  nodeNames,
}: {
  ids: string[]
  nodeNames: Map<string, string>
}) {
  if (ids.length === 0) {
    return <span className="text-muted-foreground">Ninguno</span>
  }
  return (
    <div className="flex flex-wrap gap-1">
      {ids.map((id) => (
        <StatusBadge key={id} tone="neutral">
          {nodeNames.get(id) ?? 'Ubicación'}
        </StatusBadge>
      ))}
    </div>
  )
}

function AccessGroups({
  person,
  nodeNames,
}: {
  person: Personnel
  nodeNames: Map<string, string>
}) {
  const effective = new Set(person.effectiveAccessNodeIds)
  const missing = person.authorizedAccessNodeIds.filter(
    (id) => !effective.has(id),
  )
  return (
    <CardContent className="flex flex-col gap-3 text-sm">
      <div className="flex flex-col gap-1">
        <p className="font-medium">Perfil</p>
        <NodeNames ids={person.authorizedAccessNodeIds} nodeNames={nodeNames} />
      </div>
      <div className="flex flex-col gap-1">
        <p className="font-medium">Efectivos</p>
        <NodeNames ids={person.effectiveAccessNodeIds} nodeNames={nodeNames} />
      </div>
      {missing.length > 0 ? (
        <div className="flex flex-col gap-1">
          <p className="font-medium text-warning-foreground">
            Faltan por cubrir
          </p>
          <NodeNames ids={missing} nodeNames={nodeNames} />
        </div>
      ) : null}
    </CardContent>
  )
}

export function PersonAccessCard({
  person,
  nodes,
}: {
  person: Personnel
  nodes: LocationNode[]
}) {
  const canManage = useAuth().can('personnel.manage')
  const [editing, setEditing] = useState(false)
  const nodeNames = new Map(nodes.map((node) => [node.id, node.name]))
  return (
    <>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Accesos autorizados</CardTitle>
            <CardDescription>
              El perfil define el acceso; los medios entregados lo habilitan.
            </CardDescription>
          </div>
          {canManage ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setEditing(true)}
            >
              Editar accesos
            </Button>
          ) : null}
        </CardHeader>
        <AccessGroups person={person} nodeNames={nodeNames} />
      </Card>
      {editing ? (
        <PersonAccessDialog
          person={person}
          nodes={nodes}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </>
  )
}
