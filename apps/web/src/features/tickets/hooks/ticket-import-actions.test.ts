import { QueryClient } from '@tanstack/react-query'
import type { SetStateAction } from 'react'
import { expect, it, vi } from 'vitest'

import type { ImportCommitResult, ImportRowDto } from '../import-schemas'
import {
  commitAction,
  initialState,
  type TicketImportState,
} from './ticket-import-actions'

function readyRow(): ImportRowDto {
  return {
    key: 'creation:5',
    sheet: 'creation',
    rowNumber: 5,
    status: 'ready',
    summary: 'Pérez, Ana',
    issues: [],
    candidates: [],
    details: { entries: [] },
    duplicateTickets: [],
  }
}

function readyState(): TicketImportState {
  return {
    ...initialState(),
    step: 'review',
    file: { name: 'plantilla.xlsx', base64: 'AAAA' },
    rows: [readyRow()],
    selected: new Set(['creation:5']),
  }
}

function result(ticketId: string): ImportCommitResult {
  return {
    created: 1,
    failed: 0,
    rows: [
      {
        key: 'creation:5',
        sheet: 'creation',
        rowNumber: 5,
        status: 'created',
        ticketId,
      },
    ],
  }
}

it('ignora un segundo commit mientras el primero está en curso', async () => {
  let resolveCommit: (value: ImportCommitResult) => void = () => {}
  const mutateAsync = vi.fn(
    () =>
      new Promise<ImportCommitResult>((resolve) => {
        resolveCommit = resolve
      }),
  )
  const commitMutation = { mutateAsync, reset: vi.fn() }
  const commitLock = { current: false }
  const requestId = { current: 1 }
  let current = readyState()
  const setState = (updater: SetStateAction<TicketImportState>) => {
    current = typeof updater === 'function' ? updater(current) : updater
  }
  const input = {
    state: current,
    setState,
    previewPending: false,
    commitPending: false,
    commitMutation,
    queryClient: new QueryClient(),
    commitLock,
    requestId,
  }
  const first = commitAction(input)
  const second = commitAction(input)
  expect(mutateAsync).toHaveBeenCalledTimes(1)
  resolveCommit(result('ticket-1'))
  await Promise.all([first, second])
  expect(current.step).toBe('result')
  expect(current.result?.rows[0]?.ticketId).toBe('ticket-1')
})

it('ignora el resultado si el modal se reinició durante el commit', async () => {
  let resolveCommit: (value: ImportCommitResult) => void = () => {}
  const mutateAsync = vi.fn(
    () =>
      new Promise<ImportCommitResult>((resolve) => {
        resolveCommit = resolve
      }),
  )
  const commitMutation = { mutateAsync, reset: vi.fn() }
  const commitLock = { current: false }
  const requestId = { current: 1 }
  let current = readyState()
  const setState = (updater: SetStateAction<TicketImportState>) => {
    current = typeof updater === 'function' ? updater(current) : updater
  }
  const promise = commitAction({
    state: current,
    setState,
    previewPending: false,
    commitPending: false,
    commitMutation,
    queryClient: new QueryClient(),
    commitLock,
    requestId,
  })
  requestId.current += 1
  current = initialState()
  resolveCommit(result('ticket-2'))
  await promise
  expect(current.step).toBe('upload')
  expect(current.result).toBeNull()
})
