type PgErrorInfo = {
  code?: string
  constraint?: string
}

function pgErrorInfo(error: unknown): PgErrorInfo | null {
  let current: unknown = error
  for (let depth = 0; depth < 4; depth += 1) {
    if (typeof current !== 'object' || current === null) return null
    const candidate = current as {
      code?: unknown
      constraint?: unknown
      cause?: unknown
    }
    if (typeof candidate.code === 'string') {
      return {
        code: candidate.code,
        constraint:
          typeof candidate.constraint === 'string'
            ? candidate.constraint
            : undefined,
      }
    }
    current = candidate.cause
  }
  return null
}

export function isUniqueViolation(error: unknown): boolean {
  return pgErrorInfo(error)?.code === '23505'
}

export function violatedConstraint(error: unknown): string | undefined {
  return pgErrorInfo(error)?.constraint
}

export function isForeignKeyViolation(error: unknown): boolean {
  return pgErrorInfo(error)?.code === '23503'
}

export function isCheckViolation(error: unknown): boolean {
  return pgErrorInfo(error)?.code === '23514'
}

export function isTriggerException(error: unknown): boolean {
  return pgErrorInfo(error)?.code === 'P0001'
}
