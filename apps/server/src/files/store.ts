import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'

import { AppError } from '../http/errors.js'

export type StoredFile = {
  path: string
  sha256: string
  byteSize: number
}

export class FileStore {
  private readonly root: string

  constructor(rootDir: string) {
    this.root = resolve(rootDir)
  }

  async put(
    folder: string,
    buffer: Buffer,
    extension: string,
  ): Promise<StoredFile> {
    const safeExtension = extension.replace(/[^a-z0-9]/gi, '').toLowerCase()
    const relativePath = join(folder, `${randomUUID()}.${safeExtension}`)
    const absolutePath = this.resolveInside(relativePath)
    await mkdir(dirname(absolutePath), { recursive: true })
    await writeFile(absolutePath, buffer)
    return {
      path: relativePath,
      sha256: createHash('sha256').update(buffer).digest('hex'),
      byteSize: buffer.byteLength,
    }
  }

  async get(relativePath: string): Promise<Buffer> {
    try {
      return await readFile(this.resolveInside(relativePath))
    } catch {
      throw new AppError(404, 'file_not_found', 'Archivo no encontrado')
    }
  }

  async remove(relativePath: string): Promise<void> {
    try {
      await unlink(this.resolveInside(relativePath))
    } catch {
      // Best-effort cleanup after a failed transaction.
    }
  }

  private resolveInside(relativePath: string): string {
    const target = resolve(this.root, relativePath)
    const relativeTarget = relative(this.root, target)
    if (relativeTarget.startsWith('..') || relativeTarget === '') {
      throw new Error('File path is outside the private volume')
    }
    return target
  }
}
