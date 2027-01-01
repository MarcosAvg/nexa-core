import { DetailRow } from '@/components/shared/panel-kit'
import type { Personnel } from '../schemas'

export function ContactRows({ person }: { person: Personnel }) {
  const contacts = [
    { label: 'No. Empleado', value: person.employeeNumber },
    { label: 'Correo electrónico', value: person.email },
    { label: 'Teléfono', value: person.phone },
  ]
  return (
    <>
      {contacts.map((contact) => (
        <DetailRow
          key={contact.label}
          label={contact.label}
          value={contact.value ?? '—'}
          copyValue={contact.value ?? undefined}
        />
      ))}
    </>
  )
}
