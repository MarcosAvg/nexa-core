import { sql, type SQL } from 'drizzle-orm'

export function optionalText(
  value: string | null | undefined,
  column: SQL,
): SQL {
  if (value === undefined) return column
  return value === null ? sql`null` : sql`${value}`
}
