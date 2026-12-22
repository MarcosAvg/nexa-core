import { Copy } from 'lucide-react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function DetailCard({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <CardTitle>{title}</CardTitle>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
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
    <div className="flex flex-wrap gap-2 rounded-xl bg-muted/30 p-2">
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
        'h-auto min-h-16 min-w-[6.5rem] flex-1 basis-[6.5rem] flex-col gap-1.5 px-2 py-3 text-xs',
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
