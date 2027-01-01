import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import { datedExcelName, datedExportName } from '@/lib/download'
import { ExportMenu } from './export-menu'

it('muestra el botón Exportar del menú', () => {
  const markup = renderToStaticMarkup(
    <ExportMenu
      filenamePrefix="Personal_Nexa"
      options={[
        {
          label: 'Hoja única',
          loadFile: async () => new Blob(),
        },
      ]}
    />,
  )
  expect(markup).toContain('Exportar')
})

it('genera nombres fechados con extensión xlsx o zip', () => {
  expect(datedExportName('Personal_Nexa', 'zip')).toMatch(
    /^Personal_Nexa_\d{4}-\d{2}-\d{2}\.zip$/,
  )
  expect(datedExcelName('Personal_Nexa')).toMatch(
    /^Personal_Nexa_\d{4}-\d{2}-\d{2}\.xlsx$/,
  )
})
