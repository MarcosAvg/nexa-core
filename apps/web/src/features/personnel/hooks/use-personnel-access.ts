import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'

import { fetchPersonAccessOptions } from '../api/personnel-api'
import {
  accessPayloadFromPerson,
  emptyAccessPayload,
  sameAccessPayload,
} from '../domain/person-access'
import type { PersonAccessPayload, Personnel } from '../schemas'

export function usePersonnelAccess(item: Personnel | null) {
  const accessOptions = useQuery({
    queryKey: ['personnel', 'access-options'],
    queryFn: fetchPersonAccessOptions,
  })
  const initialAccess = useMemo(
    () => (item ? accessPayloadFromPerson(item) : emptyAccessPayload()),
    [item],
  )
  const [access, setAccess] = useState<PersonAccessPayload>(initialAccess)
  const accessDirty = !sameAccessPayload(initialAccess, access)
  const accessForSubmit = item && !accessDirty ? undefined : access
  return {
    accessOptions,
    access,
    setAccess,
    accessDirty,
    accessForSubmit,
  }
}
