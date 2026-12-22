import { useMemo, useState } from 'react'

import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import type { LocationNode } from '@/features/structure'
import { filterTreeOptions, flattenTree } from '@/lib/tree'

export function MediaNodeSelector({
  nodes,
  selected,
  onChange,
}: {
  nodes: LocationNode[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const [search, setSearch] = useState('')
  const options = useMemo(
    () => flattenTree(nodes.filter((node) => node.hasAccessControl)),
    [nodes],
  )
  const visible = filterTreeOptions(options, search)
  const toggle = (id: string, checked: boolean) => {
    onChange(
      checked ? [...selected, id] : selected.filter((value) => value !== id),
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <Input
        aria-label="Buscar nodo de acceso"
        placeholder="Buscar edificio, piso o área…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div className="max-h-56 overflow-y-auto rounded-lg border p-2">
        {visible.length === 0 ? (
          <p className="p-2 text-sm text-muted-foreground">
            Sin nodos con control de acceso.
          </p>
        ) : (
          visible.map((node) => {
            const id = `media-node-${node.id}`
            return (
              <div
                key={node.id}
                style={{ paddingLeft: `${Math.min(node.depth, 5) * 16 + 4}px` }}
                className="flex min-h-11 items-center gap-2 rounded-md pr-2 text-sm hover:bg-muted/50"
              >
                <Checkbox
                  id={id}
                  checked={selected.includes(node.id)}
                  onChange={(event) => toggle(node.id, event.target.checked)}
                />
                <label htmlFor={id} className="truncate">
                  {node.name}
                </label>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
