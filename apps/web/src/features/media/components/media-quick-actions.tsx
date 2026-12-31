import {
  Ban,
  Check,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  TriangleAlert,
  Undo2,
} from 'lucide-react'
import type { ReactNode } from 'react'

import {
  PanelSection,
  QuickAction,
  QuickActionGrid,
  type QuickActionTone,
} from '@/components/shared/panel-kit'
import {
  primaryMediaAction,
  secondaryMediaActions,
  type MediaActionKey,
} from '../domain/actions'
import type { MediaDetailActionsProps } from './media-actions'

type QuickActionConfig = {
  icon: ReactNode
  label: string
  tone: QuickActionTone
  run: () => void
}

function mediaActionConfig(
  key: MediaActionKey,
  props: MediaDetailActionsProps,
): QuickActionConfig {
  const icon = (name: ReactNode) => (
    <span aria-hidden="true" className="[&>svg]:size-5">
      {name}
    </span>
  )
  const meta: Record<
    MediaActionKey,
    { label: string; tone: QuickActionTone; icon: ReactNode }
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
    retire: { label: 'Dar de baja', tone: 'destructive', icon: icon(<Ban />) },
    reactivate: {
      label: 'Reactivar',
      tone: 'success',
      icon: icon(<Undo2 />),
    },
    report: {
      label: 'Reportar falla',
      tone: 'warning',
      icon: icon(<TriangleAlert />),
    },
  }
  const run: Record<MediaActionKey, () => void> = {
    edit: props.onEdit,
    assign: props.onAssign,
    responsiva: props.onResponsiva,
    program: props.onProgram,
    deliver: props.onDeliver,
    return: props.onReturn,
    replace: () => props.onReplace?.(),
    retire: props.onRetire,
    reactivate: props.onReactivate,
    report: () => props.onReportFailure?.(),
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
    canReplace: actionProps.onReplace !== undefined,
    canReport: actionProps.canReport,
  }
  const primary = primaryMediaAction(state)
  const keys = [
    ...new Set([
      ...(primary ? [primary] : []),
      ...secondaryMediaActions(state, primary),
    ]),
  ]
  if (keys.length === 0) return null
  return (
    <PanelSection title="Acciones rápidas" framed={false}>
      <QuickActionGrid>
        {keys.map((key) => {
          const action = mediaActionConfig(key, actionProps)
          return (
            <QuickAction
              key={key}
              icon={action.icon}
              label={action.label}
              tone={action.tone}
              disabled={actionProps.pending}
              onClick={action.run}
            />
          )
        })}
      </QuickActionGrid>
    </PanelSection>
  )
}
