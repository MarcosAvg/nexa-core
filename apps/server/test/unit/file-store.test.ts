import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { FileStore } from '../../src/files/store.js'

let dir: string
let store: FileStore

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'nexa-file-store-'))
  store = new FileStore(dir)
})

afterAll(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('almacenamiento privado de archivos', () => {
  it('guarda, lee, calcula sha256 y elimina archivos', async () => {
    const stored = await store.put('responsivas', Buffer.from('hola'), 'pdf')
    expect(stored.path.startsWith('responsivas/')).toBe(true)
    expect(stored.sha256).toHaveLength(64)
    expect((await store.get(stored.path)).toString()).toBe('hola')
    await store.remove(stored.path)
    await expect(store.get(stored.path)).rejects.toMatchObject({
      code: 'file_not_found',
    })
  })

  it('rechaza rutas fuera del volumen privado', async () => {
    await expect(
      store.put('../fuera', Buffer.from('x'), 'pdf'),
    ).rejects.toThrow(/outside/)
  })
})
