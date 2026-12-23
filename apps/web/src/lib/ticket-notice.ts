import { toast } from 'sonner'

import type { DuplicateTicket } from './action-result'

export function notifyTicketCreated(
  message: string,
  duplicates: DuplicateTicket[],
): void {
  if (duplicates.length > 0) {
    const ids = duplicates.map((item) => `#${item.id.slice(0, 8)}`).join(', ')
    toast.warning('Tiquet creado con posible duplicado', {
      description: `También hay un tiquet abierto: ${ids}`,
    })
    return
  }
  toast.success(message)
}
