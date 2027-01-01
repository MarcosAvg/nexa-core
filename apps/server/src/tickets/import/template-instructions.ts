import type ExcelJS from 'exceljs'

import {
  IMPORT_MAX_FILE_BYTES,
  IMPORT_MAX_ROWS,
  IMPORT_SHEETS,
  type ImportSheet,
} from './contract.js'
import { SHEET_INFO } from './template-sheet-info.js'
import { TEMPLATE_COLORS } from './template-style.js'

const FONT = 'Aptos'

type RowKind = 'required' | 'recommended' | 'optional' | 'note'

const ROW_STYLES: Record<RowKind, { fill: string; color: string }> = {
  required: {
    fill: TEMPLATE_COLORS.requiredFill,
    color: TEMPLATE_COLORS.destructive,
  },
  recommended: {
    fill: TEMPLATE_COLORS.recommendedFill,
    color: TEMPLATE_COLORS.accentForeground,
  },
  optional: {
    fill: TEMPLATE_COLORS.optionalFill,
    color: TEMPLATE_COLORS.mutedForeground,
  },
  note: { fill: TEMPLATE_COLORS.noteFill, color: TEMPLATE_COLORS.warning },
}

const RULES: Array<{ label: string; text: string }> = [
  {
    label: 'Una fila por solicitud',
    text: 'Cada fila crea un tiquet individual. Puedes usar varias filas en la misma hoja.',
  },
  {
    label: 'Encabezados fijos',
    text: 'No modifiques las filas 1 a 4 ni agregues o quites columnas. Los datos empiezan en la fila 5.',
  },
  {
    label: 'Campos obligatorios',
    text: 'Los encabezados marcados con * deben llenarse siempre.',
  },
  {
    label: 'Desplegables',
    text: 'Usa las opciones de las listas desplegables. Los valores deben existir en la hoja Catálogos.',
  },
  {
    label: 'Modificaciones',
    text: 'Una celda vacía significa "sin cambio". Usa Reemplazar, Agregar o Quitar para los accesos.',
  },
  {
    label: 'Pisos y accesos',
    text: 'Captura varios pisos o accesos especiales separados por coma, por ejemplo: Piso 1, Piso 2. Cada columna corresponde a un tipo de medio y un edificio; captura solo destinos de ese edificio cubiertos por ese tipo.',
  },
  {
    label: 'Asignaciones',
    text: 'Usa Asignaciones solo si la persona ya tiene accesos autorizados de ese tipo de medio. Si necesita agregar accesos, usa Modificaciones: al resolverla se podrán asignar los medios.',
  },
  {
    label: 'Reposiciones y bajas',
    text: 'En Reposiciones indica solo el medio anterior y el motivo (Daño o Pérdida); el reemplazo y el destino del anterior los define quien atiende. En Bajas captura el motivo u observaciones; el destino de los medios lo define quien atiende.',
  },
  {
    label: 'Horas',
    text: 'Usa formato de 24 horas HH:MM, por ejemplo 08:00 o 17:30.',
  },
  {
    label: 'Límites',
    text: `Máximo ${IMPORT_MAX_ROWS} filas y ${IMPORT_MAX_FILE_BYTES / (1024 * 1024)} MiB por archivo. Solo se admite .xlsx.`,
  },
  {
    label: 'Plantilla anterior',
    text: 'La plantilla anterior no se acepta. Descarga esta versión desde la aplicación.',
  },
  {
    label: 'Revisión previa',
    text: 'Los datos que no coincidan con catálogos, personas o medios se marcan antes de crear los tiquets.',
  },
]

const EXAMPLES: Array<{ label: string; text: string }> = [
  {
    label: 'Alta',
    text: 'Apellidos: Pérez · Nombres: Ana · No. empleado: E-100 · Correo: ana@example.com · Teléfono: 812 020 1182 · Unidad organizacional: Dirección General · Edificio: Edificio Central · Piso base: Piso 1 · Área o equipo: Seguridad · Puesto o función: Guardia · Pisos Tarjeta RFID · Edificio Central: Piso 1, Piso 2 · Accesos especiales Tarjeta RFID · Edificio Central: Estacionamiento · Horario: Lunes a viernes · Hora de entrada: 08:00 · Hora de salida: 17:00',
  },
  {
    label: 'Modificación',
    text: 'Apellidos: Pérez · Nombres: Ana · Nuevo puesto o función: Supervisor · Acción Tarjeta RFID: Reemplazar · Pisos Tarjeta RFID · Edificio Central: Piso 2',
  },
]

function estimateHeight(text: string): number {
  const lines = text.split('\n').length + Math.ceil(text.length / 105)
  return Math.max(20, lines * 12 + 8)
}

function addTitle(sheet: ExcelJS.Worksheet): void {
  sheet.mergeCells('A1:C1')
  const title = sheet.getCell('A1')
  title.value = 'Plantilla de solicitudes'
  title.font = {
    name: FONT,
    size: 18,
    bold: true,
    color: { argb: TEMPLATE_COLORS.card },
  }
  title.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: TEMPLATE_COLORS.primary },
  }
  title.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  sheet.getRow(1).height = 48

  sheet.mergeCells('A2:C2')
  const subtitle = sheet.getCell('A2')
  subtitle.value =
    'Importación de tiquets · Lee esta hoja antes de llenar cualquier plantilla'
  subtitle.font = {
    name: FONT,
    size: 9,
    italic: true,
    color: { argb: TEMPLATE_COLORS.mutedForeground },
  }
  subtitle.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: TEMPLATE_COLORS.muted },
  }
  subtitle.alignment = {
    vertical: 'middle',
    horizontal: 'left',
    indent: 1,
    wrapText: true,
  }
  subtitle.border = {
    bottom: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
  }
  sheet.getRow(2).height = 26
}

function addSection(
  sheet: ExcelJS.Worksheet,
  row: number,
  title: string,
): number {
  sheet.mergeCells(`B${row}:C${row}`)
  const cell = sheet.getCell(`B${row}`)
  cell.value = title.toUpperCase()
  cell.font = {
    name: FONT,
    size: 10,
    bold: true,
    color: { argb: TEMPLATE_COLORS.card },
  }
  cell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: TEMPLATE_COLORS.section },
  }
  cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 }
  cell.border = {
    bottom: { style: 'medium', color: { argb: TEMPLATE_COLORS.borderStrong } },
  }
  sheet.getRow(row).height = 26
  return row + 1
}

function addRow(
  sheet: ExcelJS.Worksheet,
  row: number,
  input: { label: string; text: string; kind?: RowKind },
): number {
  const { label, text, kind = 'optional' } = input
  const style = ROW_STYLES[kind]
  const labelCell = sheet.getCell(`B${row}`)
  labelCell.value = label
  labelCell.font = {
    name: FONT,
    size: 9,
    bold: kind === 'required',
    color: { argb: style.color },
  }
  labelCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: style.fill },
  }
  labelCell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true }
  const textCell = sheet.getCell(`C${row}`)
  textCell.value = text
  textCell.font = {
    name: FONT,
    size: 9,
    color: { argb: TEMPLATE_COLORS.foreground },
  }
  textCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: TEMPLATE_COLORS.card },
  }
  textCell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true }
  for (const cell of [labelCell, textCell]) {
    cell.border = {
      top: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
      right: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
      bottom: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
      left: { style: 'thin', color: { argb: TEMPLATE_COLORS.border } },
    }
  }
  sheet.getRow(row).height = estimateHeight(text)
  return row + 1
}

function addLegend(sheet: ExcelJS.Worksheet, row: number): number {
  let next = addSection(sheet, row, 'Leyenda de colores')
  const items: Array<{ label: string; text: string; kind: RowKind }> = [
    {
      label: 'Obligatorio *',
      text: 'Debe llenarse siempre; si falta, la fila no podrá importarse.',
      kind: 'required',
    },
    {
      label: 'Recomendado',
      text: 'Ayuda a identificar mejor a la persona o el medio; complétalo si lo conoces.',
      kind: 'recommended',
    },
    {
      label: 'Opcional',
      text: 'Llénalo solo si aplica; puede quedar vacío.',
      kind: 'optional',
    },
    {
      label: 'Nota',
      text: 'Información de apoyo para capturar la solicitud correctamente.',
      kind: 'note',
    },
  ]
  for (const item of items) {
    next = addRow(sheet, next, item)
  }
  return next + 1
}

function addSheetGuide(sheet: ExcelJS.Worksheet, row: number): number {
  let next = addSection(sheet, row, 'Hojas de la plantilla')
  for (const item of IMPORT_SHEETS) {
    const info = SHEET_INFO[item.key as ImportSheet]
    next = addRow(sheet, next, {
      label: item.label,
      text: `${info.title}: ${info.description}`,
    })
  }
  return next + 1
}

function addRules(sheet: ExcelJS.Worksheet, row: number): number {
  let next = addSection(sheet, row, 'Reglas generales')
  for (const rule of RULES) {
    next = addRow(sheet, next, rule)
  }
  return next
}

function addExamples(sheet: ExcelJS.Worksheet, row: number): number {
  let next = addSection(sheet, row, 'Ejemplos')
  for (const example of EXAMPLES) {
    next = addRow(sheet, next, { ...example, kind: 'note' })
  }
  return next
}

export function addInstructionsSheet(workbook: ExcelJS.Workbook): void {
  const sheet = workbook.addWorksheet('Instrucciones')
  sheet.views = [{ showGridLines: false }]
  sheet.columns = [{ width: 4 }, { width: 34 }, { width: 96 }]
  addTitle(sheet)
  let row = addLegend(sheet, 4)
  row = addSheetGuide(sheet, row)
  row = addRules(sheet, row)
  addExamples(sheet, row)
}
