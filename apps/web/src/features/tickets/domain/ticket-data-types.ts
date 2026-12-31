export type TicketDataEntry = {
  label: string
  value: string
  link?: { kind: 'person' | 'media'; id: string }
}
