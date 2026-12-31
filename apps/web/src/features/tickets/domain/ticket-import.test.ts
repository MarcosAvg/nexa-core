import { expect, it } from 'vitest'

import type { ImportRowDto, ImportRowStatus } from '../import-schemas'
import {
  canCommitImport,
  groupImportRows,
  importSelectionCounts,
  isImportRowSelectable,
  needsPersonDecision,
  reconcileImportSelection,
} from './ticket-import'

function row(
  sheet: ImportRowDto['sheet'],
  rowNumber: number,
  status: ImportRowStatus = 'ready',
): ImportRowDto {
  return {
    key: `${sheet}:${rowNumber}`,
    sheet,
    rowNumber,
    status,
    summary: `Fila ${rowNumber}`,
    issues: [],
    candidates: [],
    details: { entries: [] },
    duplicateTickets: [],
  }
}

it('agrupa y ordena por hojas canónicas sin hojas vacías', () => {
  const groups = groupImportRows([
    row('replacement', 5),
    row('creation', 5),
    row('modification', 5),
    row('creation', 6),
  ])
  expect(groups.map((group) => group.sheet)).toEqual([
    'creation',
    'modification',
    'replacement',
  ])
  expect(groups[0]?.rows).toHaveLength(2)
  expect(groups.map((group) => group.sheet)).not.toContain('block')
})

it('reconcilia selección quitando keys inexistentes o con error', () => {
  const rows = [
    row('creation', 5, 'ready'),
    row('creation', 6, 'warning'),
    row('creation', 7, 'needs_resolution'),
    row('creation', 8, 'error'),
  ]
  const selected = reconcileImportSelection(
    rows,
    new Set([
      'creation:5',
      'creation:6',
      'creation:7',
      'creation:8',
      'creation:999',
    ]),
  )
  expect([...selected].sort()).toEqual([
    'creation:5',
    'creation:6',
    'creation:7',
  ])
  expect(isImportRowSelectable(rows[3] as ImportRowDto)).toBe(false)
})

it('cuenta estados y seleccionadas', () => {
  const rows = [
    row('creation', 5, 'ready'),
    row('creation', 6, 'warning'),
    row('creation', 7, 'needs_resolution'),
    row('creation', 8, 'error'),
  ]
  expect(
    importSelectionCounts(rows, new Set(['creation:5', 'creation:6'])),
  ).toEqual({
    selected: 2,
    ready: 1,
    warning: 1,
    needsResolution: 1,
    error: 1,
  })
})

it('decide cuándo falta persona y cuándo se puede confirmar', () => {
  const ready = row('creation', 5, 'ready')
  const needs = row('modification', 6, 'needs_resolution')
  const failed = row('modification', 7, 'error')
  const rows = [ready, needs, failed]
  expect(needsPersonDecision(ready, {})).toBe(false)
  expect(needsPersonDecision(needs, {})).toBe(true)
  expect(
    needsPersonDecision(needs, { 'modification:6': { targetPersonId: 'p-1' } }),
  ).toBe(false)
  expect(canCommitImport(rows, new Set(), {})).toBe(false)
  expect(canCommitImport(rows, new Set(['modification:6']), {})).toBe(false)
  expect(canCommitImport(rows, new Set(['modification:7']), {})).toBe(false)
  expect(canCommitImport(rows, new Set(['creation:5']), {})).toBe(true)
  expect(
    canCommitImport(rows, new Set(['creation:5', 'modification:6']), {
      'modification:6': { targetPersonId: 'p-1' },
    }),
  ).toBe(true)
})
