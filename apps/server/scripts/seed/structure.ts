import type { BuildingKey, FloorKey, UnitKey } from './fixtures.js'
import { postId, type SeedClient } from './api-client.js'

export type MediaTypeKey = 'rfid' | 'credential' | 'qr'
type TemplateKey = 'delivery' | 'replacement'

export type SeedStructure = {
  buildings: Record<BuildingKey, string>
  floors: Record<FloorKey, string>
  parking: string
  area: string
  orgUnits: Record<UnitKey, string>
  mediaTypes: Record<MediaTypeKey, string>
  templates: Record<TemplateKey, string>
}

type LocationInput = {
  typeId: string
  name: string
  parentId?: string
  hasAccessControl?: boolean
}

function createNode(client: SeedClient, input: LocationInput): Promise<string> {
  return postId(client, '/api/location-nodes', {
    nodeTypeId: input.typeId,
    name: input.name,
    parentId: input.parentId ?? null,
    hasAccessControl: input.hasAccessControl ?? false,
  })
}

type NodeTypes = {
  building: string
  floor: string
  area: string
  special: string
}

async function createNodeTypes(client: SeedClient): Promise<NodeTypes> {
  return {
    building: await postId(client, '/api/location-node-types', {
      semanticKind: 'building',
      name: 'Edificio',
    }),
    floor: await postId(client, '/api/location-node-types', {
      semanticKind: 'floor',
      name: 'Piso',
    }),
    area: await postId(client, '/api/location-node-types', {
      semanticKind: 'other_area',
      name: 'Área',
    }),
    special: await postId(client, '/api/location-node-types', {
      semanticKind: 'special_access',
      name: 'Acceso especial',
    }),
  }
}

async function createCentralBuilding(client: SeedClient, types: NodeTypes) {
  const building = await createNode(client, {
    typeId: types.building,
    name: 'Edificio Central',
    hasAccessControl: true,
  })
  const floor1 = await createNode(client, {
    typeId: types.floor,
    name: 'Piso 1',
    parentId: building,
    hasAccessControl: true,
  })
  const floor2 = await createNode(client, {
    typeId: types.floor,
    name: 'Piso 2',
    parentId: building,
    hasAccessControl: true,
  })
  const area = await createNode(client, {
    typeId: types.area,
    name: 'Área de Archivo',
    parentId: building,
  })
  const parking = await createNode(client, {
    typeId: types.special,
    name: 'Estacionamiento',
    parentId: building,
    hasAccessControl: true,
  })
  return { building, floor1, floor2, area, parking }
}

async function createNorthBuilding(client: SeedClient, types: NodeTypes) {
  const building = await createNode(client, {
    typeId: types.building,
    name: 'Edificio Norte',
    hasAccessControl: true,
  })
  const floor1 = await createNode(client, {
    typeId: types.floor,
    name: 'Piso 1',
    parentId: building,
    hasAccessControl: true,
  })
  const floor2 = await createNode(client, {
    typeId: types.floor,
    name: 'Piso 2',
    parentId: building,
    hasAccessControl: true,
  })
  return { building, floor1, floor2 }
}

async function createLocationTree(client: SeedClient) {
  const types = await createNodeTypes(client)
  const central = await createCentralBuilding(client, types)
  const north = await createNorthBuilding(client, types)
  return {
    buildings: { central: central.building, north: north.building },
    floors: {
      central1: central.floor1,
      central2: central.floor2,
      north1: north.floor1,
      north2: north.floor2,
    },
    parking: central.parking,
    area: central.area,
  }
}

async function createOrganization(client: SeedClient) {
  const directorate = await postId(client, '/api/organizational-unit-types', {
    name: 'Dirección',
  })
  const department = await postId(client, '/api/organizational-unit-types', {
    name: 'Departamento',
  })
  const general = await postId(client, '/api/organizational-units', {
    unitTypeId: directorate,
    name: 'Dirección General',
  })
  const operations = await postId(client, '/api/organizational-units', {
    unitTypeId: department,
    name: 'Dirección de Operaciones',
    parentId: general,
  })
  const security = await postId(client, '/api/organizational-units', {
    unitTypeId: department,
    name: 'Seguridad y Vigilancia',
    parentId: operations,
  })
  const administration = await postId(client, '/api/organizational-units', {
    unitTypeId: department,
    name: 'Dirección de Administración',
    parentId: general,
  })
  const hr = await postId(client, '/api/organizational-units', {
    unitTypeId: department,
    name: 'Recursos Humanos',
    parentId: administration,
  })
  return { general, operations, security, administration, hr }
}

type LocationTree = Awaited<ReturnType<typeof createLocationTree>>

async function createCatalogs(client: SeedClient, location: LocationTree) {
  const mediaTypes = {
    rfid: await postId(client, '/api/media-types', {
      name: 'Tarjeta RFID',
      description: 'Tarjeta de proximidad para controles de acceso.',
      accessNodeIds: [
        location.buildings.central,
        location.floors.central1,
        location.floors.central2,
        location.buildings.north,
        location.floors.north1,
      ],
    }),
    credential: await postId(client, '/api/media-types', {
      name: 'Credencial',
      description: 'Credencial física con foto y folio.',
      accessNodeIds: [
        location.buildings.central,
        location.floors.central1,
        location.floors.central2,
        location.parking,
        location.buildings.north,
        location.floors.north1,
        location.floors.north2,
      ],
    }),
    qr: await postId(client, '/api/media-types', {
      name: 'Código QR',
      description: 'Código temporal impreso para visitas.',
      accessNodeIds: [
        location.buildings.central,
        location.floors.central1,
        location.buildings.north,
        location.floors.north1,
        location.floors.north2,
      ],
    }),
  }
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
  return { mediaTypes, templates }
}

export async function createSeedStructure(
  client: SeedClient,
): Promise<SeedStructure> {
  const location = await createLocationTree(client)
  const organization = await createOrganization(client)
  const catalogs = await createCatalogs(client, location)
  return {
    buildings: location.buildings,
    floors: location.floors,
    parking: location.parking,
    area: location.area,
    orgUnits: organization,
    mediaTypes: catalogs.mediaTypes,
    templates: catalogs.templates,
  }
}
