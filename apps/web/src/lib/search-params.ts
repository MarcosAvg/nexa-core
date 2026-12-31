import { z } from 'zod'

export function csvListParam<T extends z.ZodType<string>>(item: T) {
  return z.preprocess((value) => {
    if (Array.isArray(value)) return value
    if (typeof value !== 'string' || value === '') return []
    return value
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
  }, z.array(item).catch([]))
}

export function appendList(
  params: URLSearchParams,
  key: string,
  values: string[],
): void {
  if (values.length > 0) params.set(key, values.join(','))
}
