import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from 'pdf-lib'

const PAGE_WIDTH = 612
const PAGE_HEIGHT = 792
const MM = 72 / 25.4
const MARGIN = 25 * MM
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const BODY_SIZE = 11
const LINE_HEIGHT = 6.5 * MM
const PARAGRAPH_GAP = 4 * MM
const TEXT_COLOR = rgb(0.1, 0.1, 0.1)
const MUTED_COLOR = rgb(68 / 255, 68 / 255, 68 / 255)
const DATE_Y = PAGE_HEIGHT - 55 * MM
const TITLE_Y = PAGE_HEIGHT - 80 * MM
const BODY_Y = PAGE_HEIGHT - 100 * MM
const SIGNATURE_Y = PAGE_HEIGHT - 220 * MM

export type ResponsivaPdfInput = {
  title: string
  placeAndDate: string
  paragraphs: string[]
  signaturePng?: Buffer
  signerName: string
  background?: { buffer: Buffer; extension: 'png' | 'jpg' }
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
  background?: PDFImage
}

async function embedBackground(
  document: PDFDocument,
  background: ResponsivaPdfInput['background'],
): Promise<PDFImage | undefined> {
  if (!background) return undefined
  return background.extension === 'png'
    ? document.embedPng(background.buffer)
    : document.embedJpg(background.buffer)
}

function drawBackground(cursor: Cursor): void {
  if (!cursor.background) return
  cursor.page.drawImage(cursor.background, {
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
    height: PAGE_HEIGHT,
  })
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
  drawBackground(cursor)
  cursor.y = BODY_Y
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
  const size = 14
  const width = cursor.fonts.bold.widthOfTextAtSize(title, size)
  cursor.page.drawText(title, {
    x: (PAGE_WIDTH - width) / 2,
    y: TITLE_Y,
    size,
    font: cursor.fonts.bold,
    color: rgb(0, 0, 0),
  })
}

function drawPlaceAndDate(cursor: Cursor, text: string): void {
  const size = 11
  const width = cursor.fonts.regular.widthOfTextAtSize(text, size)
  cursor.page.drawText(text, {
    x: PAGE_WIDTH - MARGIN - width,
    y: DATE_Y,
    size,
    font: cursor.fonts.regular,
    color: rgb(0, 0, 0),
  })
}

async function drawSignature(
  cursor: Cursor,
  signaturePng: Buffer | undefined,
  signerName: string,
): Promise<void> {
  cursor.page = cursor.document.getPages().at(-1) ?? cursor.page
  if (signaturePng) {
    const image = await cursor.document.embedPng(signaturePng)
    const size = image.scaleToFit(60 * MM, 25 * MM)
    cursor.page.drawImage(image, {
      x: (PAGE_WIDTH - size.width) / 2,
      y: SIGNATURE_Y + MM,
      width: size.width,
      height: size.height,
    })
  }
  const half = 40 * MM
  const center = PAGE_WIDTH / 2
  cursor.page.drawLine({
    start: { x: center - half, y: SIGNATURE_Y },
    end: { x: center + half, y: SIGNATURE_Y },
    thickness: 0.3 * MM,
    color: rgb(0, 0, 0),
  })
  const label = 'FIRMA DEL EMPLEADO'
  const labelWidth = cursor.fonts.bold.widthOfTextAtSize(label, 9)
  cursor.page.drawText(label, {
    x: (PAGE_WIDTH - labelWidth) / 2,
    y: SIGNATURE_Y - 5 * MM,
    size: 9,
    font: cursor.fonts.bold,
    color: MUTED_COLOR,
  })
  const nameWidth = cursor.fonts.regular.widthOfTextAtSize(signerName, 10)
  cursor.page.drawText(signerName, {
    x: (PAGE_WIDTH - nameWidth) / 2,
    y: SIGNATURE_Y - 11 * MM,
    size: 10,
    font: cursor.fonts.regular,
    color: rgb(0, 0, 0),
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
  const background = await embedBackground(document, input.background)
  const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  const cursor: Cursor = {
    document,
    page,
    fonts,
    y: BODY_Y,
    spaceWidth: fonts.regular.widthOfTextAtSize(' ', BODY_SIZE),
    background,
  }
  drawBackground(cursor)
  drawPlaceAndDate(cursor, input.placeAndDate)
  drawTitle(cursor, input.title)
  for (const paragraph of input.paragraphs) {
    for (const text of paragraph.split(/\n+/)) {
      drawParagraph(cursor, text)
    }
  }
  await drawSignature(cursor, input.signaturePng, input.signerName)
  return Buffer.from(await document.save())
}
