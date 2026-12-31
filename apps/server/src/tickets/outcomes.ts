import { AppError } from '../http/errors.js'
import type { ResolveTicketInput, TicketOutcome } from './schemas.js'

const DERIVED_OUTCOMES: Record<string, TicketOutcome> = {
  creation: 'created',
  modification: 'updated',
  block: 'blocked',
  termination: 'terminated',
  replacement: 'replaced',
  assignment: 'assigned',
}

const FAILURE_OUTCOMES = new Set<TicketOutcome>([
  'repaired',
  'no_change',
  'replaced',
])

function invalidOutcome(): never {
  throw new AppError(
    422,
    'invalid_outcome',
    'El resultado no corresponde al tipo de tiquet o a la acción',
  )
}

function failureOutcome(input: ResolveTicketInput): TicketOutcome {
  const outcome = input.outcome
  if (!outcome || !FAILURE_OUTCOMES.has(outcome)) invalidOutcome()
  if (outcome === 'replaced' && !input.replacementMediaId) {
    throw new AppError(
      422,
      'replacement_required',
      'Indica el medio de reemplazo',
    )
  }
  if (outcome !== 'replaced' && input.replacementMediaId) {
    invalidOutcome()
  }
  return outcome
}

export function resolveTicketOutcome(
  type: string,
  input: ResolveTicketInput,
): TicketOutcome {
  if (type === 'failure_report') return failureOutcome(input)
  const derived = DERIVED_OUTCOMES[type]
  if (!derived) invalidOutcome()
  if (input.outcome === 'no_change') return 'no_change'
  if (input.outcome && input.outcome !== derived) invalidOutcome()
  return derived
}
