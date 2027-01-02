import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type RefObject } from 'react'

import { ApiError } from '@/lib/api-client'

import {
  scanTemporaryPass,
  verifyExternalVisit,
} from '../api/provisional-access-api'
import {
  errorFeedback,
  missingBuildingFeedback,
  missingFloorFeedback,
  successFeedback,
  unknownErrorFeedback,
  visitFeedback,
  type ScanFeedback,
} from '../domain/scan-feedback'
import { parseVisitQr } from '../domain/visit-qr'

function feedbackForError(error: unknown): ScanFeedback {
  if (error instanceof ApiError) {
    return errorFeedback({ code: error.code, message: error.message })
  }
  return unknownErrorFeedback()
}

function feedbackForVisitError(error: unknown): ScanFeedback {
  if (error instanceof ApiError) {
    return {
      tone: 'danger',
      title: 'No se pudo verificar la visita',
      message: error.message,
    }
  }
  return unknownErrorFeedback()
}

function useTimedFeedback() {
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  function clear() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setFeedback(null)
  }

  function show(next: ScanFeedback, duration: number) {
    if (timer.current) clearTimeout(timer.current)
    setFeedback(next)
    timer.current = setTimeout(() => setFeedback(null), duration)
  }

  return { feedback, show, clear }
}

type InitialTokenInput = {
  token?: string
  building: string
  floor: string
  scanRef: RefObject<(raw: string) => void>
  onHandled?: () => void
}

function useInitialTokenScan({
  token,
  building,
  floor,
  scanRef,
  onHandled,
}: InitialTokenInput) {
  const handled = useRef<string | null>(null)
  useEffect(() => {
    if (!token) {
      handled.current = null
      return
    }
    if (!building || !floor || handled.current === token) return
    const id = setTimeout(() => {
      if (handled.current === token) return
      handled.current = token
      scanRef.current(token)
      onHandled?.()
    }, 0)
    return () => clearTimeout(id)
  }, [token, building, floor, scanRef, onHandled])
}

function useVisitMutation(feedback: ReturnType<typeof useTimedFeedback>) {
  return useMutation({
    mutationFn: (folio: string) => verifyExternalVisit(folio),
    onSuccess: (result) =>
      feedback.show(
        visitFeedback(result),
        result.status === 'accepted' ? 5000 : 4000,
      ),
    onError: (error) => feedback.show(feedbackForVisitError(error), 4000),
  })
}

function useScanMutation(feedback: ReturnType<typeof useTimedFeedback>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      token: string
      buildingId: string
      floorId: string
    }) => scanTemporaryPass(input),
    onSuccess: async (entry) => {
      feedback.show(successFeedback(entry), 5000)
      await queryClient.invalidateQueries({ queryKey: ['provisional-access'] })
    },
    onError: (error) => feedback.show(feedbackForError(error), 4000),
  })
}

export function useScanPassController({
  building,
  floor,
  initialToken,
  onTokenHandled,
}: {
  building: string
  floor: string
  initialToken?: string
  onTokenHandled?: () => void
}) {
  const feedbackState = useTimedFeedback()
  const scanRef = useRef<(raw: string) => void>(() => undefined)
  const scanMutation = useScanMutation(feedbackState)
  const visitMutation = useVisitMutation(feedbackState)
  const busy = scanMutation.isPending || visitMutation.isPending

  function scanToken(raw: string) {
    const token = raw.trim()
    if (!token || busy) return
    const folio = parseVisitQr(token)
    if (folio) {
      feedbackState.clear()
      visitMutation.mutate(folio)
      return
    }
    if (!building) {
      feedbackState.show(missingBuildingFeedback(), 4000)
      return
    }
    if (!floor) {
      feedbackState.show(missingFloorFeedback(), 4000)
      return
    }
    feedbackState.clear()
    scanMutation.mutate({ token, buildingId: building, floorId: floor })
  }

  useEffect(() => {
    scanRef.current = scanToken
  })

  useInitialTokenScan({
    token: initialToken,
    building,
    floor,
    scanRef,
    onHandled: onTokenHandled,
  })

  return {
    feedback: feedbackState.feedback,
    processing: busy,
    scanToken,
  }
}
