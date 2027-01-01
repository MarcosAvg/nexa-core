import { sql } from 'drizzle-orm'
import JSZip from 'jszip'

import type { Database } from '../db/client.js'

export const ZIP_MIME = 'application/zip'

type UnitPathRow = {
  id: string
  path: string
}

export async function loadUnitPathMap(
  db: Database,
): Promise<Map<string, string>> {
  const result = await db.execute(sql`
    with recursive unit_tree as (
      select id, name, parent_id, name::text as path
      from public.organizational_units
      where parent_id is null
      union all
      select child.id, child.name, child.parent_id,
        tree.path || ' › ' || child.name
      from public.organizational_units child
      join unit_tree tree on child.parent_id = tree.id
    )
    select id, path from unit_tree
    order by path
  `)
  const rows = result.rows as UnitPathRow[]
  return new Map(rows.map((row) => [row.id, row.path]))
}

function cleanSheetName(raw: string): string {
  const cleaned = raw
    .replace(/[:\\/?*]/g, ' ')
    .replace(/\[/g, ' ')
    .replace(/\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const truncated = cleaned.slice(0, 31).trimEnd()
  return truncated || 'Hoja'
}

export function uniqueSheetName(raw: string, used: Set<string>): string {
  const base = cleanSheetName(raw)
  const taken = (name: string) =>
    [...used].some((item) => item.toLowerCase() === name.toLowerCase())
  let candidate = base
  let index = 2
  while (taken(candidate)) {
    const suffix = ` (${index})`
    const trimmed = base.slice(0, 31 - suffix.length).trimEnd() || 'Hoja'
    candidate = `${trimmed}${suffix}`
    index += 1
  }
  used.add(candidate)
  return candidate
}

export function safeFilePart(raw: string): string {
  const normalized = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const part = normalized.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  return part || 'Unidad'
}

export function uniqueFilePart(raw: string, used: Set<string>): string {
  const base = safeFilePart(raw)
  let slug = base
  let index = 2
  while (used.has(slug.toLowerCase())) {
    slug = `${base}_${index}`
    index += 1
  }
  used.add(slug.toLowerCase())
  return slug
}

export async function zipBuffers(
  files: Array<{ name: string; buffer: Buffer }>,
): Promise<Buffer> {
  const zip = new JSZip()
  const seen = new Set<string>()
  for (const file of files) {
    if (seen.has(file.name)) {
      throw new Error(`Archivo duplicado en ZIP: ${file.name}`)
    }
    seen.add(file.name)
    zip.file(file.name, file.buffer)
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}
