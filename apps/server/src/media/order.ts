import { sql } from 'drizzle-orm'

export const MEDIA_ORDER_BY = sql`
  order by m.identifier collate public.media_identifier_natural nulls last,
    m.created_at desc, m.id
`
