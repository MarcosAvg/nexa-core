import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import type { PersonMedia, Personnel } from '@/features/personnel'

export function usePersonMediaReplace(
  person: Personnel,
  canManage: boolean,
  canReplace: boolean,
) {
  const navigate = useNavigate()
  const [replaceMedia, setReplaceMedia] = useState<PersonMedia | null>(null)
  const allowed = canReplace && person.administrativeStatus === 'active'
  const onReplace = allowed
    ? (item: PersonMedia) => {
        if (canManage) {
          setReplaceMedia(item)
          return
        }
        void navigate({
          to: '/tiquetes',
          search: {
            page: 1,
            status: '',
            type: '',
            create: 'replacement',
            targetMediaId: '',
            targetPersonId: person.id,
            oldMediaId: item.id,
          },
        })
      }
    : undefined
  return {
    replaceMedia,
    closeReplace: () => setReplaceMedia(null),
    onReplace,
  }
}
