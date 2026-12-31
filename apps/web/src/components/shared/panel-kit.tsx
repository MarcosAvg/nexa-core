import { Copy } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import type { IconButtonTone } from '@/components/ui/icon-button'
import { cn } from '@/lib/utils'

export function PanelSection({
  title,
  action,
  framed = true,
  children,
}: {
  title: string
  action?: ReactNode
  framed?: boolean
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          {title}
        </h3>
        {action}
      </div>
      {framed ? (
        <div className="rounded-xl border bg-card/60 p-4">{children}</div>
      ) : (
        children
      )}
    </section>
  )
}

export function InfoCard({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="rounded-xl border bg-muted/30 p-4">
      <h3 className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
        {title}
      </h3>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </section>
  )
}

export function InfoBlock({
  title,
  icon,
  action,
  bordered = true,
  children,
}: {
  title: string
  icon?: ReactNode
  action?: ReactNode
  bordered?: boolean
  children: ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-2', bordered && 'border-t pt-3')}>
      <div className="flex min-h-8 items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-muted-foreground">
          {icon}
          <span className="text-xs font-semibold tracking-wider uppercase">
            {title}
          </span>
        </div>
        {action}
      </div>
      {children}
    </div>
  )
}

const rowLayout =
  'grid grid-cols-[minmax(0,1fr)_minmax(0,auto)_1rem] items-start gap-x-3 gap-y-0.5 py-1.5'

export function DetailRow({
  label,
  value,
  copyValue,
}: {
  label: string
  value: ReactNode
  copyValue?: string
}) {
  const labelNode = (
    <span className="text-xs leading-5 text-muted-foreground">{label}</span>
  )
  const valueNode = (
    <span className="text-right text-sm leading-5 font-medium break-words">
      {value}
    </span>
  )
  if (!copyValue) {
    return (
      <div className={rowLayout}>
        {labelNode}
        {valueNode}
        <span aria-hidden="true" />
      </div>
    )
  }
  return (
    <button
      type="button"
      className={cn(
        rowLayout,
        'group w-full rounded-md text-left transition-colors hover:text-primary',
      )}
      title={`Copiar ${label}`}
      onClick={() => {
        void navigator.clipboard.writeText(copyValue).then(() => {
          toast.success(`${label} copiado`)
        })
      }}
    >
      {labelNode}
      {valueNode}
      <Copy
        aria-hidden="true"
        className="mt-0.5 size-3.5 shrink-0 justify-self-end opacity-0 transition-opacity group-hover:opacity-60"
      />
    </button>
  )
}

export function QuickActionGrid({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-stretch gap-1.5 rounded-xl border bg-muted/30 p-2">
      {children}
    </div>
  )
}

export type QuickActionTone = IconButtonTone

const quickActionToneClasses: Record<QuickActionTone, string> = {
  neutral:
    'text-muted-foreground hover:bg-primary/10 hover:text-primary hover:shadow-sm',
  primary: 'text-primary hover:bg-primary/10 hover:shadow-sm',
  info: 'text-info hover:bg-info/15 hover:shadow-sm dark:hover:bg-info/15',
  success:
    'text-success hover:bg-success/15 hover:shadow-sm dark:hover:bg-success/15',
  warning:
    'text-warning-foreground [&_svg]:text-warning hover:bg-warning/20 hover:shadow-sm dark:hover:bg-warning/5 dark:hover:ring-1 dark:hover:ring-warning/60',
  destructive:
    'text-destructive hover:bg-destructive/15 hover:shadow-sm dark:hover:bg-destructive/15',
}

export function QuickAction({
  icon,
  label,
  onClick,
  disabled,
  destructive,
  tone,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
  destructive?: boolean
  tone?: QuickActionTone
}) {
  const resolvedTone = destructive ? 'destructive' : (tone ?? 'neutral')
  return (
    <Button
      type="button"
      variant="ghost"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'h-auto min-h-16 flex-1 basis-[4.5rem] flex-col gap-1.5 rounded-lg px-2 py-3 [&_svg]:size-5',
        quickActionToneClasses[resolvedTone],
      )}
    >
      {icon}
      <span className="text-center text-[10px] leading-tight font-bold tracking-wide uppercase">
        {label}
      </span>
    </Button>
  )
}
