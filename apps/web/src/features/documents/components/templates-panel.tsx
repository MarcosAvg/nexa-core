import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { useReorder, type DragController } from '@/components/shared/reorder'
import { SectionHeader } from '@/components/shared/section-header'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { documentKeys } from '@/lib/query-keys'
import {
  deleteTemplate,
  fetchTemplates,
  reorderTemplates,
} from '../api/documents-api'
import type { Template } from '../schemas'
import { SettingsPanel } from './settings-panel'
import { TemplateForm } from './template-form'
import { TemplateRows } from './template-rows'

const NO_TEMPLATES: Template[] = []

type MediaTypeOption = { id: string; name: string }

function TemplateDeleteDialog({
  item,
  onClose,
}: {
  item: Template
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteTemplate(item.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: documentKeys.templates })
      toast.success('Plantilla eliminada')
      onClose()
    },
  })
  return (
    <ConfirmDialog
      open
      title="Eliminar plantilla"
      message={`¿Eliminar "${item.name}"? Si ya se usó en responsivas, el servidor lo impedirá.`}
      isPending={mutation.isPending}
      error={mutation.error}
      onConfirm={() => mutation.mutate()}
      onClose={onClose}
    />
  )
}

function TemplatesHeader({
  canManage,
  onNew,
}: {
  canManage: boolean
  onNew: () => void
}) {
  return (
    <SectionHeader
      title="Plantillas de responsiva"
      description="Texto legal versionado; cada cambio de contenido incrementa la versión."
      actions={
        canManage ? (
          <Button type="button" size="sm" className="min-h-11" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nueva plantilla
          </Button>
        ) : undefined
      }
    />
  )
}

function TemplatesContent({
  data,
  mediaTypes,
  isLoading,
  error,
  onRetry,
  canManage,
  reorder,
  onEdit,
  onDelete,
}: {
  data: Template[] | undefined
  mediaTypes: MediaTypeOption[]
  isLoading: boolean
  error: unknown
  onRetry: () => void
  canManage: boolean
  reorder: DragController
  onEdit: (item: Template) => void
  onDelete: (item: Template) => void
}) {
  if (error) {
    return (
      <ErrorAlert
        error={error}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={onRetry}
          >
            Reintentar
          </Button>
        }
      />
    )
  }
  if (isLoading) return <LoadingList />
  if (!data) return null
  if (data.length === 0) {
    return (
      <EmptyState
        title="Sin plantillas"
        description="Crea una plantilla para generar responsivas."
      />
    )
  }
  return (
    <TemplateRows
      items={data}
      mediaTypes={mediaTypes}
      canManage={canManage}
      reorder={reorder}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  )
}

export function TemplatesPanel({
  mediaTypes,
}: {
  mediaTypes: MediaTypeOption[]
}) {
  const canManage = useAuth().can('catalogs.manage')
  const queryClient = useQueryClient()
  const [form, setForm] = useState<{ item: Template | null } | null>(null)
  const [deleting, setDeleting] = useState<Template | null>(null)
  const query = useQuery({
    queryKey: documentKeys.templates,
    queryFn: fetchTemplates,
  })
  const { ordered, controller: reorder } = useReorder(
    query.data ?? NO_TEMPLATES,
    async (ids) => {
      await reorderTemplates(ids)
      await queryClient.invalidateQueries({ queryKey: documentKeys.templates })
    },
  )
  return (
    <>
      <SettingsPanel />
      <section className="flex flex-col gap-4">
        <TemplatesHeader
          canManage={canManage}
          onNew={() => setForm({ item: null })}
        />
        <TemplatesContent
          data={query.isLoading ? undefined : ordered}
          mediaTypes={mediaTypes}
          isLoading={query.isLoading}
          error={query.error}
          onRetry={() => void query.refetch()}
          canManage={canManage}
          reorder={reorder}
          onEdit={(item) => setForm({ item })}
          onDelete={setDeleting}
        />
        {form ? (
          <TemplateForm
            key={form.item?.id ?? 'new'}
            item={form.item}
            mediaTypes={mediaTypes}
            onClose={() => setForm(null)}
          />
        ) : null}
        {deleting ? (
          <TemplateDeleteDialog
            key={deleting.id}
            item={deleting}
            onClose={() => setDeleting(null)}
          />
        ) : null}
      </section>
    </>
  )
}
