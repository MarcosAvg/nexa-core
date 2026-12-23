import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import type { SignedDocument } from '@/features/documents'
import {
  deliverAssignment,
  programAssignment,
  returnAssignment,
} from '../api/media-api'

export function usePersonMediaActions() {
  const queryClient = useQueryClient()
  const [showAssign, setShowAssign] = useState(false)
  const [showRequest, setShowRequest] = useState(false)
  const [responsivaId, setResponsivaId] = useState<string | null>(null)
  const [viewDocument, setViewDocument] = useState<SignedDocument | null>(null)
  const [returnId, setReturnId] = useState<string | null>(null)
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['media'] })
    await queryClient.invalidateQueries({ queryKey: ['personnel'] })
  }
  const mutation = useMutation({
    mutationFn: (assignmentId: string) => returnAssignment(assignmentId),
    onSuccess: async () => {
      await refresh()
      toast.success('Medio desvinculado')
      setReturnId(null)
    },
  })
  const programMutation = useMutation({
    mutationFn: (assignmentId: string) => programAssignment(assignmentId),
    onSuccess: async () => {
      await refresh()
      toast.success('Programación registrada')
    },
  })
  const deliverMutation = useMutation({
    mutationFn: (assignmentId: string) => deliverAssignment(assignmentId),
    onSuccess: async () => {
      await refresh()
      toast.success('Medio entregado')
    },
  })
  return {
    showAssign,
    setShowAssign,
    showRequest,
    setShowRequest,
    responsivaId,
    setResponsivaId,
    viewDocument,
    setViewDocument,
    returnId,
    setReturnId,
    mutation,
    programMutation,
    deliverMutation,
  }
}
