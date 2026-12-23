import type { FastifyInstance } from 'fastify'

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH'

export type SeedUser = {
  id: string
  email: string
  fullName: string
  roleName: string | null
  hasGlobalScope: boolean
}

export class SeedClient {
  private cookie: string | undefined

  constructor(private readonly app: FastifyInstance) {}

  private async send<T>(
    method: Method,
    url: string,
    payload?: Record<string, unknown>,
  ): Promise<T> {
    const response = await this.app.inject({
      method,
      url,
      headers: this.cookie ? { cookie: this.cookie } : undefined,
      payload,
    })
    this.saveCookie(response.headers['set-cookie'])
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new Error(
        `${method} ${url} (${response.statusCode}): ${response.body}`,
      )
    }
    if (response.body.length === 0) return undefined as T
    return response.json<T>()
  }

  private saveCookie(header: unknown): void {
    if (!header) return
    const raw = Array.isArray(header) ? header[0] : header
    if (typeof raw === 'string') this.cookie = raw.split(';')[0]
  }

  get<T>(url: string): Promise<T> {
    return this.send<T>('GET', url)
  }

  post<T>(url: string, payload?: Record<string, unknown>): Promise<T> {
    return this.send<T>('POST', url, payload)
  }

  put<T>(url: string, payload: Record<string, unknown>): Promise<T> {
    return this.send<T>('PUT', url, payload)
  }

  patch<T>(url: string, payload: Record<string, unknown>): Promise<T> {
    return this.send<T>('PATCH', url, payload)
  }
}

export async function postId(
  client: SeedClient,
  url: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const created = await client.post<{ id: string }>(url, payload)
  return created.id
}

export async function createSeedAdmin(
  app: FastifyInstance,
  input: { email: string; fullName: string; password: string },
): Promise<{ client: SeedClient; user: SeedUser }> {
  const client = new SeedClient(app)
  const status = await client.get<{ required: boolean }>('/api/setup/status')
  if (!status.required) {
    throw new Error(
      'La base ya tiene usuarios. Ejecuta `pnpm db:reset` antes de `pnpm db:seed`.',
    )
  }
  const result = await client.post<{ user: SeedUser }>('/api/setup', input)
  return { client, user: result.user }
}

export async function loginSeedClient(
  app: FastifyInstance,
  email: string,
  password: string,
): Promise<SeedClient> {
  const client = new SeedClient(app)
  await client.post('/api/auth/login', { email, password })
  return client
}
