import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

import { postId, type SeedClient } from './api-client.js'
import {
  ASSIGNED,
  AVAILABLE,
  DELIVERED,
  type DeliveredSpec,
  type MediaSpec,
  type PermissionKey,
} from './media-fixtures.js'
import type { SeedPeople } from './people.js'
import type { SeedStructure } from './structure.js'

export type SeedInventory = {
  media: Record<string, string>
  assignments: Record<string, string>
}

type DeliveryInput = {
  client: SeedClient
  structure: SeedStructure
  person: SeedPeople[string]
  spec: DeliveredSpec
  assignmentId: string
}

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

const FLOOR_KEYS: PermissionKey[] = ['central1', 'central2', 'north1', 'north2']

function floorIds(
  structure: SeedStructure,
  permissions: PermissionKey[],
): string[] {
  const map: Partial<Record<PermissionKey, string>> = {
    central1: structure.floors.central1,
    central2: structure.floors.central2,
    north1: structure.floors.north1,
    north2: structure.floors.north2,
  }
  return permissions
    .filter((key) => FLOOR_KEYS.includes(key))
    .map((key) => map[key])
    .filter((id): id is string => id !== undefined)
}

function createMedia(
  client: SeedClient,
  structure: SeedStructure,
  spec: MediaSpec,
): Promise<string> {
  return postId(client, '/api/access-media', {
    mediaTypeId: structure.mediaTypes[spec.type],
    identifier: spec.identifier,
  })
}

async function setPersonAccess(
  client: SeedClient,
  structure: SeedStructure,
  personId: string,
  access: {
    typeKey: 'rfid' | 'credential' | 'qr'
    permissions: PermissionKey[]
  },
): Promise<void> {
  await client.put(`/api/personnel/${personId}/access`, {
    floorAccess: [
      {
        mediaTypeId: structure.mediaTypes[access.typeKey],
        floorIds: floorIds(structure, access.permissions),
      },
    ],
    specialAccessIds: access.permissions.includes('parking')
      ? [structure.parking]
      : [],
  })
}

async function demoPdfBase64(name: string, folio: string): Promise<string> {
  const document = await PDFDocument.create()
  const page = document.addPage([612, 792])
  const font = await document.embedFont(StandardFonts.Helvetica)
  page.drawText('Nexa - Responsiva de entrega', {
    x: 48,
    y: 736,
    size: 18,
    font,
    color: rgb(0.1, 0.15, 0.25),
  })
  page.drawText(`Persona: ${name}`, { x: 48, y: 690, size: 12, font })
  page.drawText(`Folio del medio: ${folio}`, { x: 48, y: 668, size: 12, font })
  page.drawText('Documento de ejemplo generado por la seed local de Nexa.', {
    x: 48,
    y: 646,
    size: 10,
    font,
    color: rgb(0.35, 0.35, 0.35),
  })
  return Buffer.from(await document.save()).toString('base64')
}

async function deliver(input: DeliveryInput): Promise<void> {
  const { client, structure, person, spec, assignmentId } = input
  const folio = spec.identifier ?? 'sin-folio'
  const fullName = `${person.firstName} ${person.lastName}`
  if (spec.method === 'uploaded') {
    const pdf = await demoPdfBase64(fullName, folio)
    await client.post(`/api/assignments/${assignmentId}/responsivas/uploaded`, {
      fileName: `responsiva-${folio}.pdf`,
      contentBase64: pdf,
    })
    return
  }
  await client.post(`/api/assignments/${assignmentId}/responsivas/generated`, {
    templateId: structure.templates.delivery,
    content: { nombre: fullName, folio, tipo: 'medio de acceso' },
    signaturePngBase64: TINY_PNG_BASE64,
  })
}

async function createDeliveredMedia(
  client: SeedClient,
  structure: SeedStructure,
  people: SeedPeople,
): Promise<{
  media: Record<string, string>
  assignments: Record<string, string>
}> {
  const media: Record<string, string> = {}
  const assignments: Record<string, string> = {}
  for (const spec of DELIVERED) {
    const person = people[spec.personKey]
    if (!person) throw new Error(`Persona desconocida: ${spec.personKey}`)
    await setPersonAccess(client, structure, person.id, {
      typeKey: spec.type,
      permissions: spec.permissions,
    })
    const mediaId = await createMedia(client, structure, spec)
    const assignmentId = await postId(
      client,
      `/api/access-media/${mediaId}/assignments`,
      { personId: person.id },
    )
    await deliver({ client, structure, person, spec, assignmentId })
    media[spec.key] = mediaId
    assignments[spec.key] = assignmentId
  }
  return { media, assignments }
}

async function createAssignedMedia(
  client: SeedClient,
  structure: SeedStructure,
  people: SeedPeople,
): Promise<{
  media: Record<string, string>
  assignments: Record<string, string>
}> {
  const media: Record<string, string> = {}
  const assignments: Record<string, string> = {}
  for (const spec of ASSIGNED) {
    const person = people[spec.personKey]
    if (!person) throw new Error(`Persona desconocida: ${spec.personKey}`)
    await setPersonAccess(client, structure, person.id, {
      typeKey: spec.type,
      permissions: spec.permissions,
    })
    const mediaId = await createMedia(client, structure, spec)
    const assignmentId = await postId(
      client,
      `/api/access-media/${mediaId}/assignments`,
      { personId: person.id },
    )
    media[spec.key] = mediaId
    assignments[spec.key] = assignmentId
  }
  return { media, assignments }
}

async function createAvailableMedia(
  client: SeedClient,
  structure: SeedStructure,
): Promise<Record<string, string>> {
  const media: Record<string, string> = {}
  for (const spec of AVAILABLE) {
    media[spec.key] = await createMedia(client, structure, spec)
  }
  const retired = await createMedia(client, structure, {
    key: 'retiredRfid',
    type: 'rfid',
    identifier: 'MED-017',
  })
  await client.post(`/api/access-media/${retired}/retire`)
  media.retiredRfid = retired
  return media
}

async function applyStatusChanges(
  client: SeedClient,
  people: SeedPeople,
): Promise<void> {
  const miguel = people.miguel
  const laura = people.laura
  if (!miguel || !laura) throw new Error('Faltan personas para estados')
  await client.post(`/api/personnel/${miguel.id}/block`)
  await client.post(`/api/personnel/${laura.id}/terminate`, {
    mediaAction: 'return',
  })
}

export async function createSeedInventory(
  client: SeedClient,
  structure: SeedStructure,
  people: SeedPeople,
): Promise<SeedInventory> {
  const delivered = await createDeliveredMedia(client, structure, people)
  const assigned = await createAssignedMedia(client, structure, people)
  const available = await createAvailableMedia(client, structure)
  await applyStatusChanges(client, people)
  return {
    media: { ...delivered.media, ...assigned.media, ...available },
    assignments: { ...delivered.assignments, ...assigned.assignments },
  }
}
