import type { FastifyInstance } from 'fastify'

import { requireActor } from '../authorization/guards.js'
import type { AuthService } from '../auth/service.js'
import type { AppConfig } from '../config.js'
import type { Database } from '../db/client.js'
import { buildDirectoryContactsExport } from './export.js'
import {
  directoryContactCreateSchema,
  directoryContactExportQuerySchema,
  directoryContactListQuerySchema,
  directoryPersonParamSchema,
} from './schemas.js'
import {
  addDirectoryContact,
  listDirectoryContactEmails,
  listDirectoryContacts,
  removeDirectoryContact,
} from './service.js'
import { exportFileName, XLSX_MIME } from '../exports/workbook.js'

type RouteDeps = {
  db: Database
  auth: AuthService
  config: AppConfig
}

export async function registerDirectoryRoutes(
  app: FastifyInstance,
  { db, auth, config }: RouteDeps,
): Promise<void> {
  app.get('/api/directory-contacts', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const query = directoryContactListQuerySchema.parse(request.query)
    return listDirectoryContacts(db, actor, query)
  })

  app.get('/api/directory-contacts/emails', async (request) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const query = directoryContactExportQuerySchema.parse(request.query)
    return { emails: await listDirectoryContactEmails(db, actor, query) }
  })

  app.get('/api/directory-contacts/export', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'personnel.view')
    const query = directoryContactExportQuerySchema.parse(request.query)
    const buffer = await buildDirectoryContactsExport(db, actor, query)
    return reply
      .header('content-type', XLSX_MIME)
      .header(
        'content-disposition',
        `attachment; filename="${exportFileName('Directorio_Contactos')}"`,
      )
      .send(buffer)
  })

  app.post('/api/directory-contacts', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const input = directoryContactCreateSchema.parse(request.body)
    return reply.status(201).send(await addDirectoryContact(db, actor, input))
  })

  app.delete('/api/directory-contacts/:personId', async (request, reply) => {
    const actor = await requireActor(auth, request, config, 'personnel.manage')
    const { personId } = directoryPersonParamSchema.parse(request.params)
    await removeDirectoryContact(db, actor, personId)
    return reply.status(204).send()
  })
}
