export const dashboardKeys = {
  personnel: ['dashboard', 'personnel'] as const,
  personnelGrowth: (key: string) =>
    ['dashboard', 'personnel-growth', key] as const,
  media: ['dashboard', 'media'] as const,
  tickets: ['dashboard', 'tickets'] as const,
  provisional: ['dashboard', 'provisional'] as const,
}

export const authKeys = {
  setupStatus: ['auth', 'setup-status'] as const,
  session: ['auth', 'session'] as const,
}

export const authorizationKeys = {
  capabilities: ['authorization', 'capabilities'] as const,
  roles: ['authorization', 'roles'] as const,
  users: (page: number, search: string) =>
    ['authorization', 'users', page, search] as const,
  userScope: (userId: string) =>
    ['authorization', 'user-scope', userId] as const,
}

export const structureKeys = {
  buildings: ['structure', 'buildings'] as const,
  locationNodes: ['structure', 'location-nodes'] as const,
  organizationalUnits: ['structure', 'organizational-units'] as const,
  schedules: ['structure', 'schedules'] as const,
}

export const mediaKeys = {
  types: ['media', 'types'] as const,
  list: (key: string) => ['media', 'list', key] as const,
  detail: (id: string) => ['media', 'detail', id] as const,
  assignments: (id: string) => ['media', 'assignments', id] as const,
  availableOptions: ['media', 'available-options'] as const,
  lookup: (identifier: string, mediaTypeId: string) =>
    ['media', 'lookup', identifier, mediaTypeId] as const,
}

export const mediaUsageKeys = {
  options: ['media-usage', 'options'] as const,
}

export const deliveriesKeys = {
  pending: (key: string) => ['deliveries', 'pending', key] as const,
}

export const documentKeys = {
  templates: ['documents', 'templates'] as const,
  settings: ['documents', 'settings'] as const,
  mailTemplates: ['documents', 'mail-templates'] as const,
  signed: (mediaId: string) => ['documents', 'signed', mediaId] as const,
  person: (personId: string) => ['documents', 'person', personId] as const,
}

export const personnelKeys = {
  list: (key: string) => ['personnel', 'list', key] as const,
  detail: (id: string) => ['personnel', 'detail', id] as const,
  media: (id: string) => ['personnel', 'media', id] as const,
  accessOptions: ['personnel', 'access-options'] as const,
}

export const directoryKeys = {
  root: ['directory'] as const,
  list: (key: string) => ['directory', 'list', key] as const,
}

export const globalSearchKeys = {
  personnel: (term: string) => ['search', 'personnel', term] as const,
  media: (term: string) => ['search', 'media', term] as const,
}

export const ticketsKeys = {
  options: ['tickets', 'options'] as const,
  importOptions: ['tickets', 'import-options'] as const,
  list: (key: string) => ['tickets', 'list', key] as const,
  detail: (id: string) => ['tickets', 'detail', id] as const,
  resolveContext: (id: string) => ['tickets', 'resolve-context', id] as const,
  resolveMediaContext: (id: string) =>
    ['tickets', 'resolve-media-context', id] as const,
  mediaOptions: (id: string, mediaTypeId: string) =>
    ['tickets', 'media-options', id, mediaTypeId] as const,
}

export const notificationsKeys = {
  root: ['notifications'] as const,
  unread: ['notifications', 'unread'] as const,
  list: (key: string) => ['notifications', 'list', key] as const,
}

export const auditKeys = {
  root: ['audit'] as const,
  list: (key: string) => ['audit', 'list', key] as const,
  options: ['audit', 'options'] as const,
}

export const provisionalAccessKeys = {
  options: ['provisional-access', 'options'] as const,
  entries: (key: string) => ['provisional-access', 'entries', key] as const,
  metrics: (key: string) => ['provisional-access', 'metrics', key] as const,
  passes: ['provisional-access', 'passes'] as const,
  personPasses: (personId: string) =>
    ['provisional-access', 'person-passes', personId] as const,
  reasons: ['provisional-access', 'reasons'] as const,
  persons: (search: string) =>
    ['provisional-access', 'persons', search] as const,
}
