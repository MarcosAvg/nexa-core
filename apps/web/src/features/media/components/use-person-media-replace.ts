import { useState } from 'react'

import type { PersonMedia, Personnel } from '@/features/personnel'

export function usePersonMediaReplace(person: Personnel, canReplace: boolean) {
  const [replaceMedia, setReplaceMedia] = useState<PersonMedia | null>(null)
  const allowed = canReplace && person.administrativeStatus === 'active'
  const onReplace = allowed
    ? (item: PersonMedia) => setReplaceMedia(item)
    : undefined
  return {
    replaceMedia,
    closeReplace: () => setReplaceMedia(null),
    onReplace,
  }
}
