import { postId, type SeedClient } from './api-client.js'

export type MediaTypeKey = 'rfid' | 'credential' | 'qr'
type TemplateKey = 'delivery' | 'replacement'

export type SeedStructure = {
  buildings: { central: string; north: string }
  floors: { central1: string; central2: string; north1: string; north2: string }
  parking: string
  northDoor: string
  orgUnits: {
    general: string
    operations: string
    security: string
    administration: string
    hr: string
  }
  mediaTypes: Record<MediaTypeKey, string>
  templates: Record<TemplateKey, string>
  schedules: Array<{ id: string; days: number[] }>
}

async function createLocationTree(client: SeedClient) {
  const central = await postId(client, '/api/buildings', {
    name: 'Edificio Central',
  })
  const central1 = await postId(client, '/api/floors', {
    buildingId: central,
    name: 'Piso 1',
  })
  const central2 = await postId(client, '/api/floors', {
    buildingId: central,
    name: 'Piso 2',
  })
  const parking = await postId(client, '/api/special-accesses', {
    buildingId: central,
    name: 'Estacionamiento',
  })
  const north = await postId(client, '/api/buildings', {
    name: 'Edificio Norte',
  })
  const north1 = await postId(client, '/api/floors', {
    buildingId: north,
    name: 'Piso 1',
  })
  const north2 = await postId(client, '/api/floors', {
    buildingId: north,
    name: 'Piso 2',
  })
  const northDoor = await postId(client, '/api/special-accesses', {
    buildingId: north,
    name: 'Puerta Norte',
  })
  return {
    buildings: { central, north },
    floors: { central1, central2, north1, north2 },
    parking,
    northDoor,
  }
}

async function createOrganization(client: SeedClient) {
  const general = await postId(client, '/api/organizational-units', {
    name: 'Dirección General',
  })
  const operations = await postId(client, '/api/organizational-units', {
    name: 'Dirección de Operaciones',
    parentId: general,
  })
  const security = await postId(client, '/api/organizational-units', {
    name: 'Seguridad y Vigilancia',
    parentId: operations,
  })
  const administration = await postId(client, '/api/organizational-units', {
    name: 'Dirección de Administración',
    parentId: general,
  })
  const hr = await postId(client, '/api/organizational-units', {
    name: 'Recursos Humanos',
    parentId: administration,
  })
  return { general, operations, security, administration, hr }
}

type LocationTree = Awaited<ReturnType<typeof createLocationTree>>

async function createMediaTypes(client: SeedClient, location: LocationTree) {
  const buildingIds = [location.buildings.central, location.buildings.north]
  const allFloors = [
    location.floors.central1,
    location.floors.central2,
    location.floors.north1,
    location.floors.north2,
  ]
  return {
    rfid: await postId(client, '/api/media-types', {
      name: 'Tarjeta RFID',
      description: 'Tarjeta de proximidad para controles de acceso.',
      color: 'blue',
      buildingIds,
      floorIds: [
        location.floors.central1,
        location.floors.central2,
        location.floors.north1,
      ],
      specialAccessIds: [location.parking],
    }),
    credential: await postId(client, '/api/media-types', {
      name: 'Credencial',
      description: 'Credencial física con foto y folio.',
      color: 'emerald',
      buildingIds,
      floorIds: allFloors,
      specialAccessIds: [location.parking],
    }),
    qr: await postId(client, '/api/media-types', {
      name: 'Código QR',
      description: 'Código temporal impreso para visitas.',
      color: 'amber',
      buildingIds,
      floorIds: allFloors,
      specialAccessIds: [location.parking, location.northDoor],
    }),
  }
}

async function createCatalogs(client: SeedClient, location: LocationTree) {
  const mediaTypes = await createMediaTypes(client, location)
  const templates = {
    delivery: await postId(client, '/api/document-templates', {
      name: 'Responsiva de entrega de medio',
      content:
        'Recibí el medio {tipo} con folio {folio} para uso exclusivo en las instalaciones. Persona: {nombre}.',
    }),
    replacement: await postId(client, '/api/document-templates', {
      name: 'Responsiva de reposición',
      content:
        'Recibo la reposición del medio {tipo} con folio {folio} en sustitución del medio anterior. Persona: {nombre}.',
    }),
  }
  const schedulePatterns = [
    { name: 'Lunes a viernes', days: [1, 2, 3, 4, 5] },
    { name: 'Lunes a sábado', days: [1, 2, 3, 4, 5, 6] },
    { name: 'Martes a sábado', days: [2, 3, 4, 5, 6] },
    { name: 'Miércoles a domingo', days: [3, 4, 5, 6, 7] },
  ]
  const schedules = []
  for (const schedule of schedulePatterns) {
    const id = await postId(client, '/api/schedules', schedule)
    schedules.push({ id, days: schedule.days })
  }
  return { mediaTypes, templates, schedules }
}

export async function createSeedStructure(
  client: SeedClient,
): Promise<SeedStructure> {
  const location = await createLocationTree(client)
  const organization = await createOrganization(client)
  const catalogs = await createCatalogs(client, location)
  return {
    ...location,
    orgUnits: organization,
    mediaTypes: catalogs.mediaTypes,
    templates: catalogs.templates,
    schedules: catalogs.schedules,
  }
}
