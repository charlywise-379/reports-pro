import { prisma } from './prisma'
import { getResend } from './email'

// Avisos por correo a los Super Admin del backoffice cuando alguien se registra (preregistro)
// y cuando confirma su correo.
export type SignupNoticeKind = 'registered' | 'confirmed'
export const CONFIRMED_NOTICE_EVENT = 'admin_notified_confirmed'
// Solo se avisa de confirmaciones recientes: al desplegar no se dispara una ráfaga con las viejas.
export const CONFIRMED_NOTICE_WINDOW_HOURS = 2

export interface ConfirmedCandidate {
  id: string
  confirmedAt: Date | null
  alreadyNotified: boolean
}

export function selectConfirmedToNotify<T extends ConfirmedCandidate>(users: T[], now: Date): T[] {
  const oldest = now.getTime() - CONFIRMED_NOTICE_WINDOW_HOURS * 3600_000
  return users.filter(u => u.confirmedAt && u.confirmedAt.getTime() >= oldest && !u.alreadyNotified)
}

export interface SignupNoticeUser {
  fullName: string | null
  email: string
  company: string | null
  phone: string | null
  createdAt: Date
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const when = (d: Date) => new Intl.DateTimeFormat('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'medium', timeStyle: 'short' }).format(d)

export function buildSignupNoticeEmail(kind: SignupNoticeKind, u: SignupNoticeUser): { subject: string; html: string; text: string } {
  const who = u.fullName?.trim() || u.email
  const subject = kind === 'registered' ? `Nuevo registro: ${who}` : `Correo confirmado: ${who}`
  const status = kind === 'registered' ? 'Aún no confirma su correo.' : 'Confirmó su correo.'
  const rows: [string, string][] = [
    ['Nombre', u.fullName?.trim() || '—'], ['Correo', u.email], ['Empresa', u.company || '—'],
    ['Teléfono', u.phone || '—'], ['Registro', `${when(u.createdAt)} (CDMX)`],
  ]
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;color:#1A1730">
<h2 style="margin:0 0 4px">${kind === 'registered' ? 'Nuevo registro en Omni Reports' : 'Un usuario confirmó su correo'}</h2>
<p style="margin:0 0 16px">${status}</p>
<table style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#5A627A">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>`).join('')}</table>
</div>`
  const text = `${kind === 'registered' ? 'Nuevo registro en Omni Reports' : 'Un usuario confirmó su correo'}\n${status}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n`
  return { subject, html, text }
}

export async function superAdminEmails(): Promise<string[]> {
  const admins = await prisma.adminUser.findMany({ where: { role: 'SUPER_ADMIN' }, select: { email: true } })
  return admins.map(a => a.email).filter(Boolean)
}

// Nunca lanza: un fallo de aviso no debe romper el registro ni el job. Devuelve true si se envió.
export async function notifySuperAdmins(kind: SignupNoticeKind, user: SignupNoticeUser): Promise<boolean> {
  try {
    const to = await superAdminEmails()
    if (!to.length) { console.warn('[AdminSignupNotice] no hay Super Admin con correo'); return false }
    const mail = buildSignupNoticeEmail(kind, user)
    const { error } = await getResend().emails.send({
      from: 'Omni Reports <reportes@flow11.mx>', to, subject: mail.subject, html: mail.html, text: mail.text,
    }) as any
    if (error) throw new Error(error.message || JSON.stringify(error))
    return true
  } catch (e: any) {
    console.error(`[AdminSignupNotice] fallo (${kind}):`, e?.message || e)
    return false
  }
}
