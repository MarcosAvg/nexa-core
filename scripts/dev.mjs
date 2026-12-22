import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const envFile = resolve(root, process.env.NEXA_ENV_FILE ?? '.env.dev')

if (process.env.NEXA_ENV_FILE !== '/dev/null' && existsSync(envFile)) {
  process.loadEnvFile(envFile)
}

const port = process.env.PORT ?? '3100'
process.env.NEXA_API_URL ??= `http://127.0.0.1:${port}`

const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'

function run(command, args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: 'inherit',
      env: process.env,
    })
    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) resolvePromise()
      else
        reject(
          new Error(`${command} ${args.join(' ')} exited with code ${code}`),
        )
    })
  })
}

const children = []
function start(command, args) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  })
  children.push(child)
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) process.exitCode = code
  })
  return child
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM')
  }
}

process.on('SIGINT', () => {
  shutdown()
  process.exit(0)
})
process.on('SIGTERM', () => {
  shutdown()
  process.exit(0)
})

try {
  await run(pnpm, ['--filter', '@nexa/server', 'db:migrate'])
  start(pnpm, ['--filter', '@nexa/server', 'dev'])
  start(pnpm, ['--filter', '@nexa/web', 'dev'])
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
