import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib'

const PAGE_WIDTH = 612
const PAGE_HEIGHT = 792
const MARGIN = 56
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const BODY_SIZE = 11
const LINE_HEIGHT = 17
const PARAGRAPH_GAP = 12
const TEXT_COLOR = rgb(0.1, 0.1, 0.1)
const MUTED_COLOR = rgb(0.4, 0.4, 0.4)

export type ResponsivaPdfInput = {
  title: string
  placeAndDate: string
  paragraphs: string[]
  signaturePng?: Buffer
  signerName: string
  footer?: string
}

type Fonts = { regular: PDFFont; bold: PDFFont }
type Word = { text: string; bold: boolean; width: number }
type Line = { words: Word[]; width: number }
type Cursor = {
  document: PDFDocument
  page: PDFPage
  fonts: Fonts
  y: number
  spaceWidth: number
}

function parseWords(text: string, fonts: Fonts): Word[] {
  const words: Word[] = []
  const push = (chunk: string, bold: boolean) => {
    const font = bold ? fonts.bold : fonts.regular
    for (const part of chunk.split(/\s+/)) {
      if (!part) continue
      words.push({
        text: part,
        bold,
        width: font.widthOfTextAtSize(part, BODY_SIZE),
      })
    }
  }
  let last = 0
  for (const match of text.matchAll(/\*\*([\s\S]+?)\*\*/g)) {
    const index = match.index ?? 0
    if (index > last) push(text.slice(last, index), false)
    push(match[1] ?? '', true)
    last = index + match[0].length
  }
  if (last < text.length) push(text.slice(last), false)
  return words
}

function layoutLines(words: Word[], spaceWidth: number): Line[] {
  const lines: Line[] = []
  let current: Word[] = []
  let width = 0
  for (const word of words) {
    const needed = current.length ? spaceWidth + word.width : word.width
    if (current.length > 0 && width + needed > CONTENT_WIDTH) {
      lines.push({ words: current, width })
      current = [word]
      width = word.width
    } else {
      current.push(word)
      width += needed
    }
  }
  if (current.length > 0) lines.push({ words: current, width })
  return lines
}

function newPage(cursor: Cursor): void {
  cursor.page = cursor.document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  cursor.y = PAGE_HEIGHT - MARGIN
}

function ensureSpace(cursor: Cursor, needed: number): void {
  if (cursor.y - needed >= MARGIN) return
  newPage(cursor)
}

function drawWord(cursor: Cursor, word: Word, x: number): void {
  cursor.page.drawText(word.text, {
    x,
    y: cursor.y,
    size: BODY_SIZE,
    font: word.bold ? cursor.fonts.bold : cursor.fonts.regular,
    color: TEXT_COLOR,
  })
}

function drawLine(cursor: Cursor, line: Line, isLast: boolean): void {
  let x = MARGIN
  const justify =
    !isLast && line.words.length > 1
      ? (CONTENT_WIDTH - line.width) / (line.words.length - 1)
      : 0
  for (const word of line.words) {
    drawWord(cursor, word, x)
    x += word.width + cursor.spaceWidth + justify
  }
}

function drawParagraph(cursor: Cursor, text: string): void {
  const words = parseWords(text, cursor.fonts)
  if (words.length === 0) return
  const lines = layoutLines(words, cursor.spaceWidth)
  for (const [index, line] of lines.entries()) {
    ensureSpace(cursor, LINE_HEIGHT)
    drawLine(cursor, line, index === lines.length - 1)
    cursor.y -= LINE_HEIGHT
  }
  cursor.y -= PARAGRAPH_GAP
}

function drawTitle(cursor: Cursor, title: string): void {
  const words = title
    .split(/\s+/)
    .filter(Boolean)
    .map((text) => ({
      text,
      width: cursor.fonts.bold.widthOfTextAtSize(text, 14),
    }))
  const lines: Array<{ words: typeof words; width: number }> = []
  let current: typeof words = []
  let width = 0
  for (const word of words) {
    const needed = current.length ? cursor.spaceWidth + word.width : word.width
    if (current.length > 0 && width + needed > CONTENT_WIDTH) {
      lines.push({ words: current, width })
      current = [word]
      width = word.width
    } else {
      current.push(word)
      width += needed
    }
  }
  if (current.length > 0) lines.push({ words: current, width })
  for (const line of lines) {
    let x = (PAGE_WIDTH - line.width) / 2
    for (const word of line.words) {
      cursor.page.drawText(word.text, {
        x,
        y: cursor.y,
        size: 14,
        font: cursor.fonts.bold,
        color: TEXT_COLOR,
      })
      x += word.width + cursor.spaceWidth
    }
    cursor.y -= 20
  }
  cursor.y -= 18
}

function drawPlaceAndDate(cursor: Cursor, text: string): void {
  const width = cursor.fonts.regular.widthOfTextAtSize(text, 10)
  cursor.page.drawText(text, {
    x: PAGE_WIDTH - MARGIN - width,
    y: cursor.y,
    size: 10,
    font: cursor.fonts.regular,
    color: TEXT_COLOR,
  })
  cursor.y -= 30
}

async function drawSignature(
  cursor: Cursor,
  signaturePng: Buffer | undefined,
  signerName: string,
): Promise<void> {
  ensureSpace(cursor, 150)
  cursor.y -= 28
  if (signaturePng) {
    const image = await cursor.document.embedPng(signaturePng)
    const scaled = image.scaleToFit(200, 80)
    cursor.page.drawImage(image, {
      x: (PAGE_WIDTH - scaled.width) / 2,
      y: cursor.y - scaled.height,
      width: scaled.width,
      height: scaled.height,
    })
    cursor.y -= scaled.height + 6
  } else {
    cursor.y -= 76
  }
  const center = PAGE_WIDTH / 2
  cursor.page.drawLine({
    start: { x: center - 110, y: cursor.y },
    end: { x: center + 110, y: cursor.y },
    thickness: 0.8,
    color: rgb(0, 0, 0),
  })
  cursor.y -= 16
  const label = 'FIRMA DEL EMPLEADO'
  const labelWidth = cursor.fonts.bold.widthOfTextAtSize(label, 9)
  cursor.page.drawText(label, {
    x: (PAGE_WIDTH - labelWidth) / 2,
    y: cursor.y,
    size: 9,
    font: cursor.fonts.bold,
    color: MUTED_COLOR,
  })
  cursor.y -= 15
  const nameWidth = cursor.fonts.regular.widthOfTextAtSize(signerName, 10)
  cursor.page.drawText(signerName, {
    x: (PAGE_WIDTH - nameWidth) / 2,
    y: cursor.y,
    size: 10,
    font: cursor.fonts.regular,
    color: TEXT_COLOR,
  })
}

function drawFooter(cursor: Cursor, footer: string | undefined): void {
  if (!footer) return
  const width = cursor.fonts.regular.widthOfTextAtSize(footer, 8)
  cursor.page.drawText(footer, {
    x: (PAGE_WIDTH - width) / 2,
    y: 28,
    size: 8,
    font: cursor.fonts.regular,
    color: MUTED_COLOR,
  })
}

export async function renderResponsivaPdf(
  input: ResponsivaPdfInput,
): Promise<Buffer> {
  const document = await PDFDocument.create()
  const fonts: Fonts = {
    regular: await document.embedFont(StandardFonts.Helvetica),
    bold: await document.embedFont(StandardFonts.HelveticaBold),
  }
  const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  const cursor: Cursor = {
    document,
    page,
    fonts,
    y: PAGE_HEIGHT - MARGIN,
    spaceWidth: fonts.regular.widthOfTextAtSize(' ', BODY_SIZE),
  }
  drawPlaceAndDate(cursor, input.placeAndDate)
  drawTitle(cursor, input.title)
  for (const paragraph of input.paragraphs) {
    for (const text of paragraph.split(/\n+/)) {
      drawParagraph(cursor, text)
    }
  }
  await drawSignature(cursor, input.signaturePng, input.signerName)
  drawFooter(cursor, input.footer)
  return Buffer.from(await document.save())
}
