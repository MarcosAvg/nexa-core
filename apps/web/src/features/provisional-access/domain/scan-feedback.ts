import type {
  ProvisionalEntry,
  VisitVerificationFields,
  VisitVerificationResult,
} from '../schemas'

type ScanFeedbackTone = 'success' | 'warning' | 'danger'

export type ScanFeedback = {
  tone: ScanFeedbackTone
  title: string
  message?: string
  entry?: ProvisionalEntry
  visit?: VisitVerificationFields
}

export type ScanErrorLike = { code: string; message?: string }

const ERROR_TITLES: Record<string, string> = {
  cooldown: 'Ya registrado hace un momento',
  invalid_pass: 'QR no válido',
  invalid_token: 'QR no válido',
  invalid_state: 'Persona no activa',
  pass_not_applicable: 'Pase no aplicable al edificio',
}

const READ_ONLY_EXTERNAL =
  'QR externo de Mi Oficina · Verificación de solo lectura, no se genera registro en Nexa.'

export function successFeedback(entry: ProvisionalEntry): ScanFeedback {
  return {
    tone: 'success',
    title: 'Registro generado correctamente',
    message: 'El acceso provisional quedó registrado.',
    entry,
  }
}

export function errorFeedback(error: ScanErrorLike): ScanFeedback {
  return {
    tone: error.code === 'cooldown' ? 'warning' : 'danger',
    title: ERROR_TITLES[error.code] ?? 'No se pudo registrar',
    message: error.message || 'No se pudo completar el registro.',
  }
}

export function unknownErrorFeedback(): ScanFeedback {
  return {
    tone: 'danger',
    title: 'No se pudo registrar',
    message: 'Ocurrió un problema al procesar el código QR. Intenta de nuevo.',
  }
}

export function missingBuildingFeedback(): ScanFeedback {
  return {
    tone: 'danger',
    title: 'Sin edificio de ingreso',
    message:
      'Configura medios de referencia en un edificio para registrar pases internos.',
  }
}

export function missingFloorFeedback(): ScanFeedback {
  return {
    tone: 'danger',
    title: 'Sin piso de ingreso',
    message: 'Selecciona el piso del edificio para registrar pases internos.',
  }
}

export function visitFeedback(result: VisitVerificationResult): ScanFeedback {
  if (result.status === 'accepted') {
    return {
      tone: 'success',
      title: 'Visita ACEPTADA',
      message: READ_ONLY_EXTERNAL,
      visit: result.fields,
    }
  }
  if (result.status === 'rejected') {
    return {
      tone: 'danger',
      title: 'Visita RECHAZADA',
      message: READ_ONLY_EXTERNAL,
      visit: result.fields,
    }
  }
  if (result.status === 'not_found') {
    return {
      tone: 'danger',
      title: 'NO EXISTE REGISTRO',
      message:
        'QR externo de Mi Oficina · No se encontró una visita con este folio.',
      visit: result.fields,
    }
  }
  return {
    tone: 'danger',
    title: 'No se pudo verificar la visita',
    message: result.message || 'No se pudo consultar el servicio externo.',
    visit: result.fields,
  }
}
