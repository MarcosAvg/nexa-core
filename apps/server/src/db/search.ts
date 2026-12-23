import { sql, type SQL } from 'drizzle-orm'

const FUZZY_THRESHOLD = 0.3
const ACCENT_MARKS = /[\u0300-\u036f]/g

export function normalizeSearchTokens(term: string): string[] {
  return [
    ...new Set(
      term
        .normalize('NFD')
        .replace(ACCENT_MARKS, '')
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean),
    ),
  ]
}

function normalizedText(expression: SQL): SQL {
  return sql`lower(unaccent(coalesce(${expression}, '')))`
}

function tokenCondition(expressions: SQL[], token: string): SQL {
  const matches = expressions.map((expression) => {
    const normalized = normalizedText(expression)
    const substring = sql`strpos(${normalized}, ${token}) > 0`
    if (token.length < 3) return substring
    return sql`(
      ${substring}
      or word_similarity(${token}, ${normalized}) >= ${FUZZY_THRESHOLD}
    )`
  })
  return sql`(${sql.join(matches, sql` or `)})`
}

export function fuzzySearchCondition(
  expressions: SQL[],
  term: string,
): SQL | null {
  const tokens = normalizeSearchTokens(term)
  if (tokens.length === 0) return null
  return sql.join(
    tokens.map((token) => tokenCondition(expressions, token)),
    sql` and `,
  )
}
