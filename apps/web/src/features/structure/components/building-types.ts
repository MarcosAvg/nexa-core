import type { Floor, SpecialAccess } from '../schemas'

export type ChildKind = 'floor' | 'special'

export type ChildTarget = {
  kind: ChildKind
  buildingId: string
  item: Floor | SpecialAccess | null
}

export type DeleteTarget =
  | { kind: 'building'; id: string; name: string }
  | { kind: 'floor' | 'special'; id: string; name: string }

export type ChildCallbacks = {
  onAdd: (target: ChildTarget) => void
  onEdit: (target: ChildTarget) => void
  onDelete: (target: DeleteTarget) => void
}
