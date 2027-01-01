import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext

beforeAll(async () => {
  ctx = await prepareTestDatabase()
})

afterAll(async () => {
  await ctx.close()
})

it('siembra los roles por defecto en instalación limpia', async () => {
  const result = await ctx.db.execute(sql`
    select r.name, count(rc.capability_code)::int as capabilities
    from public.roles r
    left join public.role_capabilities rc on rc.role_id = r.id
    where lower(r.name) in (
      'gestor de accesos',
      'operador de tiquets',
      'consulta',
      'solicitante'
    )
    group by r.name
    order by r.name
  `)
  expect(result.rows).toEqual([
    { name: 'Consulta', capabilities: 7 },
    { name: 'Gestor de accesos', capabilities: 11 },
    { name: 'Operador de tiquets', capabilities: 8 },
    { name: 'Solicitante', capabilities: 4 },
  ])
})
