export type Actor = {
  id: string
  email: string
  fullName: string
  roleId: string | null
  roleName: string | null
  capabilities: string[]
  hasGlobalScope: boolean
}
