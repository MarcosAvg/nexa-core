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
  locationTypes: ['structure', 'location-types'] as const,
  locationNodes: ['structure', 'location-nodes'] as const,
  orgTypes: ['structure', 'org-types'] as const,
  organizationalUnits: ['structure', 'organizational-units'] as const,
}

export const mediaKeys = {
  types: ['media', 'types'] as const,
}

export const documentKeys = {
  templates: ['documents', 'templates'] as const,
}

export const personnelKeys = {
  list: (key: string) => ['personnel', 'list', key] as const,
  detail: (id: string) => ['personnel', 'detail', id] as const,
  media: (id: string) => ['personnel', 'media', id] as const,
}
