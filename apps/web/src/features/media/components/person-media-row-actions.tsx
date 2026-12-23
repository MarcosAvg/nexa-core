import { Link } from '@tanstack/react-router'
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  RefreshCw,
  RotateCcw,
  Settings,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import type { SignedDocument } from '@/features/documents'
import type { PersonMedia } from '@/features/personnel'
import { mediaSearchSchema } from '../schemas'

const emptyMediaSearch = mediaSearchSchema.parse({})

type SecondaryActionsProps = {
  item: PersonMedia
  canManage: boolean
  onReplace?: () => void
  onReturn: () => void
}

type ResponsivaActionProps = {
  item: PersonMedia
  document?: SignedDocument
  canManage: boolean
  onResponsiva: () => void
  onViewResponsiva: (document: SignedDocument) => void
}

export type PersonMediaActionsProps = SecondaryActionsProps &
  ResponsivaActionProps & {
    onProgram: () => void
    onDeliver: () => void
  }

function primaryPersonAction(item: PersonMedia) {
  if (item.deliveredAt !== null) return null
  if (item.requiresProgramming && item.programmedAt === null) return 'program'
  return item.requiresResponsiva ? null : 'deliver'
}

function PersonMediaPrimary({
  action,
  onProgram,
  onDeliver,
}: {
  action: ReturnType<typeof primaryPersonAction>
  onProgram: () => void
  onDeliver: () => void
}) {
  if (action === 'program') {
    return (
      <IconButton
        label="Programar"
        icon={<Settings aria-hidden="true" />}
        tone="info"
        onClick={onProgram}
      />
    )
  }
  if (action === 'deliver') {
    return (
      <IconButton
        label="Marcar entregado"
        icon={<CheckCircle2 aria-hidden="true" />}
        tone="success"
        onClick={onDeliver}
      />
    )
  }
  return null
}

function ResponsivaAction({
  item,
  document,
  canManage,
  onResponsiva,
  onViewResponsiva,
}: ResponsivaActionProps) {
  const className =
    'min-h-11 gap-1.5 px-3 text-success hover:bg-success/10 hover:text-success'
  const content = (
    <>
      <FileText aria-hidden="true" />
      <span className="text-[10px] font-bold uppercase">Responsiva</span>
    </>
  )
  if (document) {
    return (
      <Button
        type="button"
        variant="ghost"
        className={className}
        onClick={() => onViewResponsiva(document)}
      >
        {content}
      </Button>
    )
  }
  if (!canManage || !item.requiresResponsiva || item.deliveredAt !== null) {
    return null
  }
  const disabled = item.requiresProgramming && item.programmedAt === null
  return (
    <Button
      type="button"
      variant="ghost"
      disabled={disabled}
      className={className}
      onClick={onResponsiva}
    >
      {content}
    </Button>
  )
}

function SecondaryActions({
  item,
  canManage,
  onReplace,
  onReturn,
}: SecondaryActionsProps) {
  return (
    <>
      <Button
        asChild
        variant="ghost"
        size="icon"
        aria-label="Ver medio"
        title="Ver medio"
        className="size-11 border-transparent text-muted-foreground shadow-none hover:bg-muted hover:text-foreground"
      >
        <Link to="/medios" search={{ ...emptyMediaSearch, detailId: item.id }}>
          <ExternalLink aria-hidden="true" />
        </Link>
      </Button>
      {onReplace ? (
        <IconButton
          label="Reponer"
          icon={<RefreshCw aria-hidden="true" />}
          tone="info"
          onClick={onReplace}
        />
      ) : null}
      {canManage ? (
        <IconButton
          label="Desvincular"
          icon={<RotateCcw aria-hidden="true" />}
          tone="destructive"
          onClick={onReturn}
        />
      ) : null}
    </>
  )
}

export function PersonMediaActions(props: PersonMediaActionsProps) {
  const { item, document, canManage, onResponsiva, onViewResponsiva } = props
  const { onProgram, onDeliver, onReturn, onReplace } = props
  return (
    <div className="flex flex-wrap items-center justify-between gap-1 border-t border-border/60 bg-background/60 p-2">
      <ResponsivaAction
        item={item}
        document={document}
        canManage={canManage}
        onResponsiva={onResponsiva}
        onViewResponsiva={onViewResponsiva}
      />
      <div className="ml-auto flex items-center gap-1">
        {canManage ? (
          <PersonMediaPrimary
            action={primaryPersonAction(item)}
            onProgram={onProgram}
            onDeliver={onDeliver}
          />
        ) : null}
        <SecondaryActions
          item={item}
          canManage={canManage}
          onReplace={onReplace}
          onReturn={onReturn}
        />
      </div>
    </div>
  )
}
