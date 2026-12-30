import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'

import { FormActions } from './form-actions'
import { Modal } from './modal'
import { ModalFooter } from './modal-footer'

describe('ModalFooter', () => {
  it('mueve las acciones fuera del cuerpo desplazable del modal', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(
        <Modal open onClose={() => {}} title="Probar">
          <p>Contenido</p>
          <ModalFooter>
            <button type="button" data-testid="footer-button">
              Guardar
            </button>
          </ModalFooter>
        </Modal>,
      )
    })
    const button = document.querySelector('[data-testid="footer-button"]')
    expect(button).not.toBeNull()
    expect(button?.closest('.overflow-y-auto')).toBeNull()
    expect(button?.closest('[data-slot="modal-footer"]')).not.toBeNull()
    act(() => root.unmount())
    container.remove()
  })
})

describe('FormActions dentro de Modal', () => {
  it('envía el formulario desde el pie del modal', () => {
    let submitted = false
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => {
      root.render(
        <Modal open onClose={() => {}} title="Probar">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              submitted = true
            }}
          >
            <input aria-label="campo" />
            <FormActions
              isPending={false}
              onCancel={() => {}}
              submitLabel="Guardar"
            />
          </form>
        </Modal>,
      )
    })
    const button = Array.from(document.querySelectorAll('button')).find(
      (item) => item.textContent === 'Guardar',
    )
    expect(button?.closest('.overflow-y-auto')).toBeNull()
    act(() => button?.click())
    expect(submitted).toBe(true)
    act(() => root.unmount())
    container.remove()
  })
})
