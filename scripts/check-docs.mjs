import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const ignoredDirs = new Set([
  'node_modules',
  '.git',
  'dist',
  'playwright-report',
  'test-results',
  'coverage',
])
const linkPattern = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g

function walk(dir) {
  const entries = readdirSync(dir)
  const files = []
  for (const entry of entries) {
    if (ignoredDirs.has(entry)) continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) files.push(...walk(full))
    else if (extname(entry) === '.md') files.push(full)
  }
  return files
}

const failures = []
for (const file of walk(root)) {
  const content = readFileSync(file, 'utf8')
  for (const match of content.matchAll(linkPattern)) {
    const target = match[1]
    if (!target || /^(https?:|mailto:|#)/.test(target)) continue
    const pathPart = target.split('#')[0]
    if (!pathPart) continue
    const resolved = resolve(dirname(file), pathPart)
    if (!existsSync(resolved)) {
      failures.push(`${relative(root, file)} -> ${target}`)
    }
  }
}

if (failures.length > 0) {
  console.error('Enlaces relativos rotos:')
  for (const failure of failures) console.error(`  ${failure}`)
  process.exit(1)
}
console.log('Documentación: enlaces relativos válidos')
