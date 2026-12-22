import { useEffect, useMemo, useRef } from 'react'
import { PaperclipIcon, XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function FilePreview({
  value,
  onRemove,
}: {
  value: File
  onRemove: () => void
}) {
  const previewUrl = useMemo(
    () => (value.type.startsWith('image/') ? URL.createObjectURL(value) : null),
    [value],
  )
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    },
    [previewUrl],
  )
  return (
    <div className="flex items-center gap-3 rounded-lg border p-2 text-sm">
      {previewUrl ? (
        <img
          src={previewUrl}
          alt=""
          className="size-14 shrink-0 rounded-md object-cover"
        />
      ) : (
        <PaperclipIcon
          aria-hidden="true"
          className="size-6 shrink-0 text-muted-foreground"
        />
      )}
      <span className="min-w-0 flex-1 truncate text-muted-foreground">
        {value.name}
      </span>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11"
        onClick={onRemove}
      >
        <XIcon aria-hidden="true" />
        Quitar
      </Button>
    </div>
  )
}

export function FileField({
  id,
  label,
  accept,
  value,
  onChange,
  hint,
  error,
  className,
}: {
  id: string
  label: string
  accept?: string
  value: File | null
  onChange: (file: File | null) => void
  hint?: string
  error?: string
  className?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(event) => {
          onChange(event.target.files?.[0] ?? null)
          event.target.value = ''
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => inputRef.current?.click()}
        >
          <PaperclipIcon aria-hidden="true" />
          {value ? 'Reemplazar archivo' : 'Elegir archivo'}
        </Button>
      </div>
      {value ? (
        <FilePreview value={value} onRemove={() => onChange(null)} />
      ) : null}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
