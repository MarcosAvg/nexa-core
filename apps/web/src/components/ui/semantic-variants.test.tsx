import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { StatusBadge } from '@/components/shared/status-badge'
import { badgeVariants } from './badge'
import { buttonVariants } from './button'

describe('variantes semánticas', () => {
  it('incluye variantes suaves de acción y estado', () => {
    for (const variant of ['success', 'info', 'warning'] as const) {
      expect(buttonVariants({ variant })).toContain(`bg-${variant}-soft`)
      expect(badgeVariants({ variant })).toContain('rounded-full')
    }
    expect(buttonVariants({ variant: 'destructive' })).toContain(
      'bg-destructive-soft',
    )
  })

  it('renderiza StatusBadge con el tinte de su tono', () => {
    const markup = renderToStaticMarkup(
      <StatusBadge tone="warning">Pausado</StatusBadge>,
    )
    expect(markup).toContain('bg-warning-soft')
    expect(markup).toContain('Pausado')
  })
})
