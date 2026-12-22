import { Construction } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { PageHeader } from './page-header'

export function ModulePlaceholder({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <Alert>
        <Construction aria-hidden="true" />
        <AlertTitle>Módulo en construcción</AlertTitle>
        <AlertDescription>
          Esta sección se habilitará en la siguiente fase del frontend.
        </AlertDescription>
      </Alert>
    </>
  )
}
