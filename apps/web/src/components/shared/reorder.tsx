import { useMutation } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react'
import { useMemo, useState, type DragEvent, type KeyboardEvent } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type HandleProps = {
  draggable: boolean
  'aria-label': string
  title: string
  onDragStart: (event: DragEvent<HTMLElement>) => void
  onDragEnd: () => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

type TargetProps = {
  onDragOver: (event: DragEvent<HTMLElement>) => void
  onDragLeave: (event: DragEvent<HTMLElement>) => void
  onDrop: (event: DragEvent<HTMLElement>) => void
  'data-over'?: 'true'
  'data-dragging'?: 'true'
}

export type DragController = {
  isPending: boolean
  moveBy: (id: string, delta: -1 | 1) => void
  canMoveBy: (id: string, delta: -1 | 1) => boolean
  moveTo: (draggedId: string, targetId: string) => void
  handleProps: (id: string, label: string) => HandleProps
  targetProps: (id: string) => TargetProps
}

export function moveIds(
  currentIds: string[],
  draggedId: string,
  targetId: string,
): string[] | null {
  if (draggedId === targetId) return null
  const from = currentIds.indexOf(draggedId)
  const to = currentIds.indexOf(targetId)
  if (from < 0 || to < 0) return null
  const next = currentIds.filter((id) => id !== draggedId)
  const targetIndex = next.indexOf(targetId)
  next.splice(from < to ? targetIndex + 1 : targetIndex, 0, draggedId)
  return next
}

export function stepIds(
  currentIds: string[],
  id: string,
  delta: -1 | 1,
): string[] | null {
  const from = currentIds.indexOf(id)
  const to = from + delta
  if (from < 0 || to < 0 || to >= currentIds.length) return null
  const next = [...currentIds]
  const [moved] = next.splice(from, 1)
  if (moved) next.splice(to, 0, moved)
  return next
}

function handlePropsFor({
  id,
  label,
  moveBy,
  setDraggingId,
  setOverId,
}: {
  id: string
  label: string
  moveBy: (id: string, delta: -1 | 1) => void
  setDraggingId: (id: string | null) => void
  setOverId: (id: string | null) => void
}): HandleProps {
  return {
    draggable: true,
    'aria-label': `Reordenar ${label}`,
    title: 'Arrastra para mover o usa flechas arriba y abajo',
    onDragStart: (event) => {
      setDraggingId(id)
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', id)
    },
    onDragEnd: () => {
      setDraggingId(null)
      setOverId(null)
    },
    onKeyDown: (event) => {
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault()
        moveBy(id, event.key === 'ArrowUp' ? -1 : 1)
      }
    },
  }
}

function targetPropsFor({
  id,
  draggingId,
  overId,
  setDraggingId,
  setOverId,
  moveTo,
}: {
  id: string
  draggingId: string | null
  overId: string | null
  setDraggingId: (id: string | null) => void
  setOverId: (id: string | null) => void
  moveTo: (draggedId: string, targetId: string) => void
}): TargetProps {
  return {
    'data-over': overId === id && draggingId !== id ? 'true' : undefined,
    'data-dragging': draggingId === id ? 'true' : undefined,
    onDragOver: (event) => {
      event.stopPropagation()
      if (!draggingId) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      setOverId(id)
    },
    onDragLeave: (event) => {
      event.stopPropagation()
      if (overId === id) setOverId(null)
    },
    onDrop: (event) => {
      event.stopPropagation()
      event.preventDefault()
      const draggedId = draggingId || event.dataTransfer.getData('text/plain')
      setDraggingId(null)
      setOverId(null)
      if (draggedId) moveTo(draggedId, id)
    },
  }
}

function useDragController({
  currentIds,
  commit,
  isPending,
}: {
  currentIds: string[]
  commit: (ids: string[]) => void
  isPending: boolean
}): DragController {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const moveBy = (id: string, delta: -1 | 1) => {
    const next = stepIds(currentIds, id, delta)
    if (next) commit(next)
  }
  const moveTo = (draggedId: string, targetId: string) => {
    const next = moveIds(currentIds, draggedId, targetId)
    if (next) commit(next)
  }
  return {
    isPending,
    moveBy,
    moveTo,
    canMoveBy: (id, delta) => {
      const index = currentIds.indexOf(id)
      return (
        index >= 0 && index + delta >= 0 && index + delta < currentIds.length
      )
    },
    handleProps: (id, label) =>
      handlePropsFor({ id, label, moveBy, setDraggingId, setOverId }),
    targetProps: (id) =>
      targetPropsFor({
        id,
        draggingId,
        overId,
        setDraggingId,
        setOverId,
        moveTo,
      }),
  }
}

export function useReorder<T extends { id: string }>(
  items: T[],
  reorder: (ids: string[]) => Promise<unknown>,
): { ordered: T[]; controller: DragController } {
  const serverKey = items.map((item) => item.id).join(',')
  const serverIds = useMemo(
    () => (serverKey ? serverKey.split(',') : []),
    [serverKey],
  )
  const [local, setLocal] = useState<{
    serverKey: string
    ids: string[]
  } | null>(null)
  const ids = local && local.serverKey === serverKey ? local.ids : serverIds
  const mutation = useMutation({
    mutationFn: reorder,
    onError: () => {
      setLocal(null)
      toast.error('No se pudo guardar el orden')
    },
  })
  const ordered = useMemo(() => {
    const byId = new Map(items.map((item) => [item.id, item]))
    const result = ids
      .map((id) => byId.get(id))
      .filter((item): item is T => item !== undefined)
    const present = new Set(result.map((item) => item.id))
    for (const item of items) {
      if (!present.has(item.id)) result.push(item)
    }
    return result
  }, [ids, items])
  const commit = (next: string[]) => {
    if (mutation.isPending) return
    setLocal({ serverKey, ids: next })
    mutation.mutate(next)
  }
  const controller = useDragController({
    currentIds: ordered.map((item) => item.id),
    commit,
    isPending: mutation.isPending,
  })
  return { ordered, controller }
}

export function ReorderHandle({
  id,
  label,
  controller,
  className,
}: {
  id: string
  label: string
  controller: DragController
  className?: string
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      {...controller.handleProps(id, label)}
      className={cn(
        'hidden cursor-grab active:cursor-grabbing lg:inline-flex',
        className,
      )}
    >
      <GripVertical aria-hidden="true" />
    </Button>
  )
}

export function ReorderButtons({
  id,
  label,
  controller,
}: {
  id: string
  label: string
  controller: DragController
}) {
  return (
    <span className="inline-flex lg:hidden">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={!controller.canMoveBy(id, -1) || controller.isPending}
        aria-label={`Mover ${label} arriba`}
        onClick={() => controller.moveBy(id, -1)}
      >
        <ChevronUp aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={!controller.canMoveBy(id, 1) || controller.isPending}
        aria-label={`Mover ${label} abajo`}
        onClick={() => controller.moveBy(id, 1)}
      >
        <ChevronDown aria-hidden="true" />
      </Button>
    </span>
  )
}
