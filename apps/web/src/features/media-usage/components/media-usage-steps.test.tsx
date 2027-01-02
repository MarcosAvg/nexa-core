import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { MediaUsagePreview } from '../schemas'
import {
  MediaUsageResultsStep,
  MediaUsageUploadStep,
} from './media-usage-steps'

const preview: MediaUsagePreview = {
  mediaType: { id: 'type-1', name: 'Credencial' },
  threshold: 10,
  totalRows: 4,
  uniqueFolios: 3,
  matchedCount: 2,
  unmatchedCount: 1,
  totalUses: 25,
  averageUses: 12.5,
  lowUseCount: 1,
  noUseCount: 0,
  duplicates: [
    {
      folio: 'MED-1',
      occurrences: 2,
      totalCount: 20,
      rows: [
        { count: 15, daysInactive: 2 },
        { count: 5, daysInactive: 4 },
      ],
    },
  ],
  matched: [
    {
      personId: 'person-1',
      firstName: 'Ana',
      lastName: 'Pérez',
      employeeNumber: '100',
      email: null,
      organizationalUnitId: 'unit-1',
      organizationalUnitName: 'Dirección',
      buildingId: 'building-1',
      buildingName: 'Central',
      baseFloorId: 'floor-1',
      baseFloorName: 'Piso 1',
      administrativeStatus: 'active',
      mediaId: 'media-1',
      mediaIdentifier: 'MED-1',
      mediaStatus: 'delivered',
      count: 20,
      daysInactive: 2,
      usageLevel: 'moderado',
    },
    {
      personId: 'person-2',
      firstName: 'Luis',
      lastName: 'Gómez',
      employeeNumber: null,
      email: null,
      organizationalUnitId: 'unit-2',
      organizationalUnitName: 'Operaciones',
      buildingId: 'building-1',
      buildingName: 'Central',
      baseFloorId: 'floor-1',
      baseFloorName: 'Piso 1',
      administrativeStatus: 'active',
      mediaId: 'media-2',
      mediaIdentifier: 'MED-2',
      mediaStatus: 'delivered',
      count: 5,
      daysInactive: 8,
      usageLevel: 'bajo',
    },
  ],
  unmatched: [{ folio: 'MED-99', count: 3, daysInactive: 12 }],
  units: [
    { unitId: 'unit-1', unitName: 'Dirección', matchedCount: 1 },
    { unitId: 'unit-2', unitName: 'Operaciones', matchedCount: 1 },
  ],
}

function renderUpload(
  overrides: Partial<Parameters<typeof MediaUsageUploadStep>[0]> = {},
) {
  return renderToStaticMarkup(
    <MediaUsageUploadStep
      options={{
        mediaType: { id: 'type-1', name: 'Credencial' },
        defaultThreshold: 10,
      }}
      optionsLoading={false}
      creationLimitDate=""
      inactivityLimitDate=""
      isDownloading={false}
      isReading={false}
      error={null}
      onDownload={() => {}}
      onFileSelected={() => {}}
      onChangeCreationLimitDate={() => {}}
      onChangeInactivityLimitDate={() => {}}
      onClose={() => {}}
      {...overrides}
    />,
  )
}

function renderResults(
  overrides: Partial<Parameters<typeof MediaUsageResultsStep>[0]> = {},
) {
  return renderToStaticMarkup(
    <MediaUsageResultsStep
      preview={preview}
      threshold={10}
      selectedUnitId=""
      exporting={null}
      error={null}
      onThresholdChange={() => {}}
      onUnitChange={() => {}}
      onImportAnother={() => {}}
      onExportXlsx={() => {}}
      onExportZip={() => {}}
      {...overrides}
    />,
  )
}

describe('paso de carga del conteo de uso', () => {
  it('muestra tipo configurado, fechas, botones y textos base', () => {
    const markup = renderUpload()
    expect(markup).toContain('Conteo de uso de medios')
    expect(markup).toContain('Credencial')
    expect(markup).toContain('Descargar plantilla')
    expect(markup).toContain('Seleccionar archivo')
    expect(markup).toContain('Fecha límite de creación')
    expect(markup).toContain('Fecha límite de inactividad')
  })

  it('muestra error de archivo', () => {
    const markup = renderUpload({ error: 'Archivo inválido' })
    expect(markup).toContain('Archivo inválido')
  })

  it('avisa cuando no hay tipo de medio configurado', () => {
    const markup = renderUpload({
      options: { mediaType: null, defaultThreshold: 10 },
    })
    expect(markup).toContain(
      'Configura el tipo de medio en Estructura → Ajustes → Conteo de uso',
    )
  })
})

describe('paso de resultados del conteo de uso', () => {
  it('muestra estadísticas, tabla, no encontrados, duplicados y exportaciones', () => {
    const markup = renderResults()
    expect(markup).toContain('Directorio con conteo')
    expect(markup).toContain('No encontrados')
    expect(markup).toContain('Exportar XLSX')
    expect(markup).toContain('Todas las unidades (ZIP)')
    expect(markup).toContain('Umbral de bajo uso')
    expect(markup).toContain('Duplicados')
    expect(markup).toContain('Ana Pérez')
    expect(markup).toContain('MED-1')
    expect(markup).toContain('MED-99')
    expect(markup).toContain('Moderado')
    expect(markup).toContain('Unidad organizacional')
    expect(markup).toContain('<details')
    expect(markup).toContain('Importar otro archivo')
  })

  it('deshabilita exportaciones mientras se exporta', () => {
    const markup = renderResults({ exporting: 'xlsx' })
    expect(markup).toMatch(
      /<button[^>]*disabled[^>]*>[\s\S]*?Exportar XLSX<\/button>/,
    )
    expect(markup).toMatch(
      /<button[^>]*disabled[^>]*>[\s\S]*?Todas las unidades \(ZIP\)<\/button>/,
    )
  })

  it('mantiene habilitados los controles mientras carga y deshabilita exportaciones', () => {
    const markup = renderResults({ loading: true })
    expect(markup).not.toMatch(
      /<input[^>]*id="media-usage-threshold"[^>]*disabled/,
    )
    expect(markup).not.toMatch(/<select[^>]*id="media-usage-unit"[^>]*disabled/)
    expect(markup).toMatch(
      /<button[^>]*disabled[^>]*>[\s\S]*?Exportar XLSX<\/button>/,
    )
    expect(markup).toMatch(
      /<button[^>]*disabled[^>]*>[\s\S]*?Todas las unidades \(ZIP\)<\/button>/,
    )
  })

  it('muestra aviso sin coincidencias y oculta exportaciones', () => {
    const markup = renderResults({
      preview: { ...preview, matched: [], unmatched: [], units: [] },
    })
    expect(markup).toContain('Sin coincidencias')
    expect(markup).not.toContain('Exportar XLSX')
    expect(markup).not.toContain('Todas las unidades (ZIP)')
  })
})
