import {
  AlertTriangle,
  Check,
  Clock,
  ExternalLink,
  RefreshCw,
  ScanLine,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

import { statusLabel, statusTone } from '../domain/status'
import type { ScanFeedback } from '../domain/scan-feedback'
import type { ProvisionalEntry, VisitVerificationFields } from '../schemas'

const TONE_CLASSES = {
  success:
    'border-success/30 bg-success/10 text-success dark:border-success/35 dark:bg-success/20',
  warning:
    'border-warning/35 bg-warning/15 text-warning-foreground dark:border-warning/35 dark:bg-warning/20 dark:text-warning',
  danger:
    'border-destructive/25 bg-destructive/10 text-destructive dark:border-destructive/35 dark:bg-destructive/20',
} as const

function FeedbackBox({ feedback }: { feedback: ScanFeedback }) {
  const Icon =
    feedback.tone === 'success'
      ? Check
      : feedback.tone === 'warning'
        ? Clock
        : AlertTriangle
  return (
    <div
      className={cn(
        'flex items-start gap-2 rounded-lg border p-3',
        TONE_CLASSES[feedback.tone],
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">
        <p className="text-sm leading-tight font-bold">{feedback.title}</p>
        {feedback.message ? (
          <p className="text-xs leading-snug opacity-90">{feedback.message}</p>
        ) : null}
      </div>
    </div>
  )
}

function DataField({
  label,
  children,
  wide = false,
}: {
  label: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <div
      className={cn(
        'min-h-[54px] rounded-lg border bg-muted/50 px-3 py-2',
        wide && 'col-span-2',
      )}
    >
      <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
        {label}
      </p>
      <div className="text-sm font-semibold break-words">{children}</div>
    </div>
  )
}

function EntryFields({ entry }: { entry: ProvisionalEntry }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <DataField label="Persona" wide>
        {entry.personName}
      </DataField>
      <DataField label="No. empleado">
        {entry.employeeNumber ? `# ${entry.employeeNumber}` : '—'}
      </DataField>
      <DataField label="Unidad">{entry.organizationalUnitName}</DataField>
      <DataField label="Edificio">{entry.buildingName}</DataField>
      <DataField label="Piso">{entry.floorName ?? '—'}</DataField>
      <DataField label="Motivo">{entry.reasonName}</DataField>
      <DataField label="Medio de acceso">
        {entry.mediaTypeName ?? '—'}
      </DataField>
      <DataField label="Estado del medio">
        <StatusBadge tone={statusTone(entry.statusAtRegistration)}>
          {statusLabel(entry.statusAtRegistration)}
        </StatusBadge>
      </DataField>
    </div>
  )
}

function textOrDash(value: string | null | undefined): string {
  return value || '—'
}

function VisitFields({ visit }: { visit: VisitVerificationFields }) {
  const rows: Array<[string, string]> = [
    ['Entidad', textOrDash(visit.entity)],
    ['Motivo', textOrDash(visit.reason)],
    ['Ubicación', textOrDash(visit.location)],
    ['Piso', textOrDash(visit.floor)],
    ['Folio', textOrDash(visit.folio)],
    ['Fecha', textOrDash(visit.date)],
    ['Hora', textOrDash(visit.time)],
    ['Acompañantes', visit.companions != null ? String(visit.companions) : '—'],
    ['Registra', textOrDash(visit.registeredBy)],
  ]
  return (
    <div className="grid grid-cols-2 gap-2">
      <DataField label="Visitante" wide>
        {textOrDash(visit.visitorName)}
      </DataField>
      {rows.map(([label, value]) => (
        <DataField key={label} label={label}>
          {value}
        </DataField>
      ))}
    </div>
  )
}

function ProcessingBox() {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-info/25 bg-info/10 p-3 text-sm text-info">
      <RefreshCw aria-hidden="true" className="size-4 shrink-0 animate-spin" />
      <div>
        <p className="leading-tight font-bold">Validando QR...</p>
        <p className="text-xs opacity-90">
          Espera un momento mientras se procesa la lectura.
        </p>
      </div>
    </div>
  )
}

function ManualEntry({
  token,
  setToken,
  onSubmit,
}: {
  token: string
  setToken: (value: string) => void
  onSubmit: () => void
}) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
        Ingresar token o enlace manualmente
      </summary>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
      >
        <Input
          aria-label="Token o enlace del QR"
          placeholder="Token, enlace o QR de Mi Oficina"
          className="min-h-11"
          value={token}
          onChange={(event) => setToken(event.target.value)}
        />
        <Button
          type="submit"
          variant="outline"
          className="min-h-11"
          disabled={!token.trim()}
        >
          Leer
        </Button>
      </form>
    </details>
  )
}

function FeedbackBadge({ feedback }: { feedback: ScanFeedback | null }) {
  if (feedback?.visit) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full border border-info/30 bg-info/10 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-info uppercase">
          <ExternalLink aria-hidden="true" className="size-3" />
          QR externo · Mi Oficina
        </span>
        <span className="text-[10px] font-semibold text-info">
          Solo lectura · No genera registro en Nexa
        </span>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-primary uppercase">
        <ScanLine aria-hidden="true" className="size-3" />
        QR temporal Nexa
      </span>
      <span className="text-[10px] font-semibold text-primary">
        Registro de acceso provisional
      </span>
    </div>
  )
}

export function ScanSidePanel({
  feedback,
  processing,
  manualToken,
  setManualToken,
  onSubmitManual,
}: {
  feedback: ScanFeedback | null
  processing: boolean
  manualToken: string
  setManualToken: (value: string) => void
  onSubmitManual: () => void
}) {
  return (
    <div
      className="flex flex-col gap-3 rounded-xl border bg-card/85 p-4"
      aria-live="assertive"
    >
      <FeedbackBadge feedback={feedback} />
      {feedback ? (
        <>
          <FeedbackBox feedback={feedback} />
          {feedback.entry ? <EntryFields entry={feedback.entry} /> : null}
          {feedback.visit ? <VisitFields visit={feedback.visit} /> : null}
        </>
      ) : processing ? (
        <ProcessingBox />
      ) : (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <ScanLine aria-hidden="true" className="size-4" />
          Los datos de la persona o visita aparecerán aquí al leer el QR.
        </p>
      )}
      <ManualEntry
        token={manualToken}
        setToken={setManualToken}
        onSubmit={onSubmitManual}
      />
    </div>
  )
}
