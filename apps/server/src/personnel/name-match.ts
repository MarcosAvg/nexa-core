const ACCENT_MARKS = /[\u0300-\u036f]/g

export function normalizePersonName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(ACCENT_MARKS, '')
    .replace(/\s+/g, ' ')
}

function sameLengthWithinOneEdit(left: string, right: string): boolean {
  let differences = 0
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) differences += 1
    if (differences > 1) return false
  }
  return true
}

function longerByOneWithinOneEdit(short: string, long: string): boolean {
  let shortIndex = 0
  let longIndex = 0
  let skipped = false
  while (shortIndex < short.length && longIndex < long.length) {
    if (short[shortIndex] === long[longIndex]) {
      shortIndex += 1
      longIndex += 1
      continue
    }
    if (skipped) return false
    skipped = true
    longIndex += 1
  }
  return true
}

function withinOneEdit(left: string, right: string): boolean {
  if (left === right) return true
  if (Math.min(left.length, right.length) <= 2) return false
  if (Math.abs(left.length - right.length) > 1) return false
  if (left.length === right.length) {
    return sameLengthWithinOneEdit(left, right)
  }
  const short = left.length < right.length ? left : right
  const long = left.length < right.length ? right : left
  return longerByOneWithinOneEdit(short, long)
}

function similarNames(left: string, right: string): boolean {
  const first = normalizePersonName(left)
  const second = normalizePersonName(right)
  if (!first || !second) return false
  return withinOneEdit(first, second)
}

export function similarPersonNames(
  left: { firstName: string; lastName: string },
  right: { firstName: string; lastName: string },
): boolean {
  return (
    similarNames(left.firstName, right.firstName) &&
    similarNames(left.lastName, right.lastName)
  )
}
