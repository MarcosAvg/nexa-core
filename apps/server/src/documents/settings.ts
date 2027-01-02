import { sql } from 'drizzle-orm'

import { recordAudit } from '../audit/record.js'
import type { Actor } from '../auth/authorization.js'
import type { Database, Executor } from '../db/client.js'
import { isForeignKeyViolation } from '../db/errors.js'
import { AppError } from '../http/errors.js'
import type { InstanceSettingsUpdateInput } from './schemas.js'

export type InstanceSettingsDto = {
  organizationName: string
  city: string
  replacementCost: string
  timezone: string
  qrEmailSubject: string
  qrEmailBody: string
  responsivaEmailSubject: string
  responsivaEmailBody: string
  usageMediaTypeId: string | null
  usageThreshold: number
}

export type MailTemplatesDto = {
  organizationName: string
  timezone: string
  qr: { subject: string; body: string }
  responsiva: { subject: string; body: string }
}

type SettingsRow = {
  organization_name: string
  city: string
  replacement_cost: string
  timezone: string
  qr_email_subject: string
  qr_email_body: string
  responsiva_email_subject: string
  responsiva_email_body: string
  usage_media_type_id: string | null
  usage_threshold: number
}

function toDto(row: SettingsRow): InstanceSettingsDto {
  return {
    organizationName: row.organization_name,
    city: row.city,
    replacementCost: row.replacement_cost,
    timezone: row.timezone,
    qrEmailSubject: row.qr_email_subject,
    qrEmailBody: row.qr_email_body,
    responsivaEmailSubject: row.responsiva_email_subject,
    responsivaEmailBody: row.responsiva_email_body,
    usageMediaTypeId: row.usage_media_type_id,
    usageThreshold: row.usage_threshold,
  }
}

export async function getInstanceSettings(
  db: Executor,
): Promise<InstanceSettingsDto> {
  const result = await db.execute(sql`
    select organization_name, city, replacement_cost, timezone,
      qr_email_subject, qr_email_body,
      responsiva_email_subject, responsiva_email_body,
      usage_media_type_id, usage_threshold
    from public.instance_settings
    where id
  `)
  const row = result.rows[0] as SettingsRow | undefined
  if (!row) throw new Error('Instance settings row is missing')
  return toDto(row)
}

export async function getMailTemplates(
  db: Executor,
): Promise<MailTemplatesDto> {
  const settings = await getInstanceSettings(db)
  return {
    organizationName: settings.organizationName,
    timezone: settings.timezone,
    qr: {
      subject: settings.qrEmailSubject,
      body: settings.qrEmailBody,
    },
    responsiva: {
      subject: settings.responsivaEmailSubject,
      body: settings.responsivaEmailBody,
    },
  }
}

async function writeBaseSettings(
  tx: Executor,
  input: InstanceSettingsUpdateInput,
): Promise<void> {
  await tx.execute(sql`
    update public.instance_settings
    set
      organization_name = coalesce(${input.organizationName ?? null}::text, organization_name),
      city = coalesce(${input.city ?? null}::text, city),
      replacement_cost = coalesce(${input.replacementCost ?? null}::text, replacement_cost),
      timezone = coalesce(${input.timezone ?? null}::text, timezone),
      qr_email_subject = coalesce(${input.qrEmailSubject ?? null}::text, qr_email_subject),
      qr_email_body = coalesce(${input.qrEmailBody ?? null}::text, qr_email_body),
      responsiva_email_subject = coalesce(${input.responsivaEmailSubject ?? null}::text, responsiva_email_subject),
      responsiva_email_body = coalesce(${input.responsivaEmailBody ?? null}::text, responsiva_email_body)
    where id
  `)
}

async function writeUsageSettings(
  tx: Executor,
  input: InstanceSettingsUpdateInput,
): Promise<void> {
  const keepUsageType = input.usageMediaTypeId === undefined
  await tx.execute(sql`
    update public.instance_settings
    set
      usage_media_type_id = case
        when ${keepUsageType}::boolean then usage_media_type_id
        else ${input.usageMediaTypeId ?? null}::uuid
      end,
      usage_threshold = coalesce(${input.usageThreshold ?? null}::integer, usage_threshold)
    where id
  `)
}

export async function updateInstanceSettings(
  db: Database,
  actor: Actor,
  input: InstanceSettingsUpdateInput,
): Promise<InstanceSettingsDto> {
  try {
    return await db.transaction(async (tx) => {
      await writeBaseSettings(tx, input)
      await writeUsageSettings(tx, input)
      await recordAudit(tx, {
        actorId: actor.id,
        entityType: 'instance_settings',
        entityId: 'default',
        action: 'updated',
        data: { ...input },
      })
      return getInstanceSettings(tx)
    })
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new AppError(
        422,
        'invalid_media_type',
        'El tipo de medio indicado no existe',
      )
    }
    throw error
  }
}
