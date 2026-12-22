export const CAPABILITIES = [
  'users.view',
  'users.manage',
  'roles.view',
  'roles.manage',
  'catalogs.view',
  'catalogs.manage',
  'structure.view',
  'structure.manage',
  'personnel.view',
  'personnel.manage',
  'media.view',
  'media.manage',
  'responsives.view',
  'responsives.manage',
  'tickets.view',
  'tickets.create',
  'tickets.attend',
  'audit.view',
  'audit.purge',
] as const

export type Capability = (typeof CAPABILITIES)[number]
