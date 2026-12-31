import { z } from 'zod'

export function csvList<T extends z.ZodType<string>>(item: T) {
  return z.preprocess((value) => {
    if (value === undefined || value === null || value === '') return undefined
    const raw = Array.isArray(value) ? value : String(value).split(',')
    const items = raw.map((part) => String(part).trim()).filter(Boolean)
    return items.length > 0 ? items : undefined
  }, z.array(item).optional())
}
