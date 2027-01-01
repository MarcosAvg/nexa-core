import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { FormSection } from '@/components/shared/form-section'
import { Button } from '@/components/ui/button'
import { documentKeys } from '@/lib/query-keys'
import {
  removeTemplateBackground,
  templateBackgroundUrl,
  uploadTemplateBackground,
} from '../api/documents-api'
import type { Template } from '../schemas'

function readFileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer'))
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      resolve(result.slice(result.indexOf(',') + 1))
    }
    reader.readAsDataURL(file)
  })
}

function useTemplateBackground(item: Template) {
  const queryClient = useQueryClient()
  const [version, setVersion] = useState(0)
  const [hasBackground, setHasBackground] = useState(item.hasBackground)
  const refresh = async (next: boolean) => {
    setVersion((value) => value + 1)
    setHasBackground(next)
    await queryClient.invalidateQueries({ queryKey: documentKeys.templates })
  }
  const upload = useMutation({
    mutationFn: (file: File) =>
      readFileBase64(file).then((base64) =>
        uploadTemplateBackground(item.id, base64),
      ),
    onSuccess: async () => {
      await refresh(true)
      toast.success('Fondo de plantilla actualizado')
    },
  })
  const remove = useMutation({
    mutationFn: () => removeTemplateBackground(item.id),
    onSuccess: async () => {
      await refresh(false)
      toast.success('Fondo de plantilla eliminado')
    },
  })
  return { version, hasBackground, upload, remove }
}

function BackgroundControls({
  hasBackground,
  uploadPending,
  removePending,
  onFile,
  onRemove,
}: {
  hasBackground: boolean
  uploadPending: boolean
  removePending: boolean
  onFile: (file: File) => void
  onRemove: () => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border px-4 text-sm font-medium">
        {hasBackground ? 'Cambiar fondo' : 'Subir fondo'}
        <input
          type="file"
          accept="image/png,image/jpeg"
          className="sr-only"
          disabled={uploadPending}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) onFile(file)
            event.target.value = ''
          }}
        />
      </label>
      {hasBackground ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={removePending}
          onClick={onRemove}
        >
          Quitar fondo
        </Button>
      ) : null}
    </div>
  )
}

export function TemplateBackgroundSection({ item }: { item: Template }) {
  const state = useTemplateBackground(item)
  return (
    <FormSection
      title="Fondo de la responsiva"
      description="Imagen PNG o JPG de página completa; puede incluir los logos institucionales. Opcional."
    >
      {state.hasBackground ? (
        <img
          src={templateBackgroundUrl(item.id, state.version)}
          alt="Fondo actual de la plantilla"
          className="max-h-64 w-auto rounded-lg border object-contain"
        />
      ) : (
        <p className="text-sm text-muted-foreground">Sin fondo configurado.</p>
      )}
      <BackgroundControls
        hasBackground={state.hasBackground}
        uploadPending={state.upload.isPending}
        removePending={state.remove.isPending}
        onFile={(file) => state.upload.mutate(file)}
        onRemove={() => state.remove.mutate()}
      />
      {state.upload.error || state.remove.error ? (
        <p className="text-xs text-destructive">
          No se pudo actualizar el fondo.
        </p>
      ) : null}
    </FormSection>
  )
}
