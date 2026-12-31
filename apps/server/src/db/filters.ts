import { sql, type SQL } from 'drizzle-orm'

export function valueIn(column: SQL, values: string[]): SQL {
  return sql`${column} in (${sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  )})`
}
