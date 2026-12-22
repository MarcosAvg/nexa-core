import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib'

const PAGE_WIDTH = 595
const PAGE_HEIGHT = 842
const MARGIN = 48
const MAX_CHARS = 88

export type ResponsivaPdfInput = {
  title: string
  legalText: string
  fields: Array<{ label: string; value: string }>
  signaturePng?: Buffer
}

function wrapLine(line: string): string[] {
  if (line.length <= MAX_CHARS) return [line]
  const words = line.split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length > MAX_CHARS) {
      if (current) lines.push(current)
      current = word
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)
  return lines
}

function addPage(document: PDFDocument): PDFPage {
  return document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
}

type DrawCursor = {
  document: PDFDocument
  page: PDFPage
  font: PDFFont
  y: number
}

function ensurePage(cursor: DrawCursor, neededHeight = 0): void {
  if (cursor.y - neededHeight > MARGIN) return
  cursor.page = addPage(cursor.document)
  cursor.y = PAGE_HEIGHT - MARGIN
}

function drawLines(cursor: DrawCursor, lines: string[], size = 10): void {
  for (const line of lines) {
    for (const wrapped of wrapLine(line)) {
      ensurePage(cursor)
      cursor.page.drawText(wrapped, {
        x: MARGIN,
        y: cursor.y,
        font: cursor.font,
        size,
        color: rgb(0.1, 0.1, 0.1),
      })
      cursor.y -= size + 5
    }
  }
}

export async function renderResponsivaPdf(
  input: ResponsivaPdfInput,
): Promise<Buffer> {
  const document = await PDFDocument.create()
  const font = await document.embedFont(StandardFonts.Helvetica)
  const page = addPage(document)
  const cursor: DrawCursor = { document, page, font, y: PAGE_HEIGHT - MARGIN }
  drawLines(cursor, [input.title], 16)
  cursor.y -= 8
  const fieldLines = input.fields.map(
    (field) => `${field.label}: ${field.value}`,
  )
  drawLines(cursor, fieldLines)
  cursor.y -= 8
  drawLines(cursor, [input.legalText])
  if (input.signaturePng) {
    const image = await document.embedPng(input.signaturePng)
    const scaled = image.scaleToFit(220, 100)
    cursor.y -= 20
    ensurePage(cursor, scaled.height)
    const imageY = cursor.y - scaled.height
    cursor.page.drawImage(image, {
      x: MARGIN,
      y: imageY,
      width: scaled.width,
      height: scaled.height,
    })
  }
  const bytes = await document.save()
  return Buffer.from(bytes)
}
