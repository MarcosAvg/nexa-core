import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { documentKeys } from '@/lib/query-keys'
import { updateInstanceSettings } from '../api/documents-api'
import type { InstanceSettings } from '../schemas'

export function useSaveSettings(successMessage: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Partial<InstanceSettings>) =>
      updateInstanceSettings(input),
    onSuccess: async (updated) => {
      queryClient.setQueryData(documentKeys.settings, updated)
      await queryClient.invalidateQueries({ queryKey: documentKeys.settings })
      toast.success(successMessage)
    },
  })
}
