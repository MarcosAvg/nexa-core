export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function datedExcelName(prefix: string): string {
  return `${prefix}_${new Date().toISOString().slice(0, 10)}.xlsx`
}
