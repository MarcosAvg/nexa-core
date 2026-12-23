import {
  Check,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { PanelSection } from '@/components/shared/panel-kit'
import { Button } from '@/components/ui/button'
import { IconButton, type IconButtonTone } from '@/components/ui/icon-button'
import {
  primaryMediaAction,
  secondaryMediaActions,
  type MediaActionKey,
} from '../domain/actions'
import type { MediaDetailActionsProps } from './media-actions'

type QuickActionConfig = {
  icon: ReactNode
  label: string
  tone: IconButtonTone
  run: () => void
}

function mediaActionConfig(
  key: MediaActionKey,
  props: MediaDetailActionsProps,
): QuickActionConfig {
  const icon = (name: ReactNode) => (
    <span aria-hidden="true" className="[&>svg]:size-4">
      {name}
    </span>
  )
  const meta: Record<
    MediaActionKey,
    { label: string; tone: IconButtonTone; icon: ReactNode }
  > = {
    edit: { label: 'Editar', tone: 'neutral', icon: icon(<Pencil />) },
    assign: { label: 'Asignar', tone: 'primary', icon: icon(<Plus />) },
    responsiva: {
      label: 'Responsiva',
      tone: 'success',
      icon: icon(<FileText />),
    },
    program: { label: 'Programar', tone: 'info', icon: icon(<Settings />) },
    deliver: { label: 'Entregar', tone: 'success', icon: icon(<Check />) },
    return: {
      label: 'Desvincular',
      tone: 'destructive',
      icon: icon(<RotateCcw />),
    },
    replace: { label: 'Reponer', tone: 'info', icon: icon(<RefreshCw />) },
  }
  const run: Record<MediaActionKey, () => void> = {
    edit: props.onEdit,
    assign: props.onAssign,
    responsiva: props.onResponsiva,
    program: props.onProgram,
    deliver: props.onDeliver,
    return: props.onReturn,
    replace: () => props.onReplace?.(),
  }
  return { ...meta[key], run: run[key] }
}

export function MediaQuickActions({
  actionProps,
}: {
  actionProps: MediaDetailActionsProps
}) {
  const state = {
    status: actionProps.media.status,
    hasActiveAssignment: actionProps.activeAssignment !== null,
    isDelivered: actionProps.activeAssignment?.deliveredAt != null,
    isProgrammed: actionProps.activeAssignment?.programmedAt != null,
    requiresProgramming: actionProps.media.requiresProgramming,
    requiresResponsiva: actionProps.media.requiresResponsiva,
    canManage: actionProps.canManage,
  }
  const primary = primaryMediaAction(state)
  const keys = [
    ...new Set([
      ...(primary ? [primary] : []),
      ...secondaryMediaActions(state, primary),
    ]),
  ].filter((key) => key !== 'replace' || actionProps.onReplace)
  if (keys.length === 0) return null
  return (
    <PanelSection title="Acciones rápidas" framed={false}>
      <div className="flex flex-wrap items-center justify-end gap-1 rounded-xl border bg-muted/30 p-2">
        {keys.map((key) => {
          const action = mediaActionConfig(key, actionProps)
          if (key === 'responsiva') {
            return (
              <Button
                key={key}
                type="button"
                variant="ghost"
                disabled={actionProps.pending}
                onClick={action.run}
                className="min-h-11 border-transparent px-3 text-xs font-bold tracking-wide text-success uppercase shadow-none hover:bg-success/10 hover:text-success"
              >
                {action.icon}
                Responsiva
              </Button>
            )
          }
          return (
            <IconButton
              key={key}
              label={action.label}
              icon={action.icon}
              tone={action.tone}
              disabled={actionProps.pending}
              onClick={action.run}
            />
          )
        })}
      </div>
    </PanelSection>
  )
}
