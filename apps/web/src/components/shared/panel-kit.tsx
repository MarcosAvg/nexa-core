import { Copy } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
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
      <div className="flex items-center justify-between gap-2">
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

export function DetailRow({
  label,
  value,
  copyValue,
}: {
  label: string
  value: ReactNode
  copyValue?: string
}) {
  const content = (
    <>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="max-w-[65%] text-right text-sm font-medium break-words">
        {value}
      </span>
    </>
  )
  if (!copyValue) {
    return (
      <div className="flex items-start justify-between gap-4 py-1.5">
        {content}
      </div>
    )
  }
  return (
    <button
      type="button"
      className="group flex w-full items-start justify-between gap-4 rounded-md py-1.5 text-left transition-colors hover:text-primary"
      title={`Copiar ${label}`}
      onClick={() => {
        void navigator.clipboard.writeText(copyValue).then(() => {
          toast.success(`${label} copiado`)
        })
      }}
    >
      {content}
      <Copy
        aria-hidden="true"
        className="mt-0.5 size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-60"
      />
    </button>
  )
}

export function QuickActionGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/30 p-2 sm:grid-cols-4">
      {children}
    </div>
  )
}

export function QuickAction({
  icon,
  label,
  onClick,
  disabled,
  destructive,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
  destructive?: boolean
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'h-auto min-h-16 flex-col gap-1.5 px-2 py-3 text-xs',
        destructive
          ? 'text-destructive hover:text-destructive'
          : 'text-muted-foreground hover:text-primary',
      )}
    >
      {icon}
      <span>{label}</span>
    </Button>
  )
}
