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
  locationNodes: ['structure', 'location-nodes'] as const,
  organizationalUnits: ['structure', 'organizational-units'] as const,
}
