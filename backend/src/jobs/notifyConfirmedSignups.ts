import { prisma } from '../lib/prisma'
import { CONFIRMED_NOTICE_EVENT, CONFIRMED_NOTICE_WINDOW_HOURS, notifySuperAdmins, selectConfirmedToNotify } from '../lib/adminSignupNotice'

// Avisa por correo a los Super Admin cuando un usuario confirma su correo (corre cada pocos minutos).
// Se lee auth.users porque la confirmación ocurre en Supabase, sin pasar por el backend.
// Cada usuario se avisa una sola vez: queda en AuditLog (event = admin_notified_confirmed).
export async function notifyConfirmedSignups(now: Date = new Date()): Promise<void> {
  try {
    const since = new Date(now.getTime() - CONFIRMED_NOTICE_WINDOW_HOURS * 3600_000)
    const rows = await prisma.$queryRaw<{ id: string; confirmed_at: Date }[]>`select id::text as id, email_confirmed_at as confirmed_at from auth.users where email_confirmed_at >= ${since}`
    if (!rows.length) return
    const ids = rows.map(r => r.id)
    const notified = new Set((await prisma.auditLog.findMany({ where: { event: CONFIRMED_NOTICE_EVENT, userId: { in: ids } }, select: { userId: true } })).map(r => r.userId))
    const toSend = selectConfirmedToNotify(rows.map(r => ({ id: r.id, confirmedAt: r.confirmed_at, alreadyNotified: notified.has(r.id) })), now)
    for (const c of toSend) {
      const user = await prisma.user.findUnique({ where: { id: c.id }, select: { fullName: true, email: true, company: true, phone: true, createdAt: true } })
      if (!user) continue
      if (await notifySuperAdmins('confirmed', user)) {
        await prisma.auditLog.create({ data: { userId: c.id, event: CONFIRMED_NOTICE_EVENT, metadata: { email: user.email } } })
      }
    }
  } catch (e: any) {
    console.error('[ConfirmedSignups] error:', e?.message || e)
  }
}
