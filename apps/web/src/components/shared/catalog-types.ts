export type CatalogItem = {
  id: string
  name: string
  description: string | null
  isActive: boolean
  semanticKind?: string
}

export type CatalogFormValues = {
  name: string
  description: string
  semanticKind: string
  isActive: boolean
}

export type SemanticOption = { value: string; label: string }
