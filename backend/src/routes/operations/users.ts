import { Router, Request, Response } from 'express'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { requireAdmin } from '../../middleware/requireAdmin'
import { supabaseAdmin } from '../../lib/supabaseAdmin'
import { reportQueue } from '../../lib/queue'
import { stripe } from '../../lib/stripe'
import { deleteFromR2 } from '../../lib/r2'
import { setUserPassword } from '../../lib/adminSetPassword'
import { confirmUserEmail } from '../../lib/adminConfirmEmail'
import { sendPasswordResetEmail } from '../../lib/email'
import { updateUserSchema } from '../../lib/adminUserSchema'

const router = Router()

router.get('/', requireAdmin, async (req: Request, res: Response) => {
  try {
    const { module, status, search, accountType, page = '1', pageSize = '25' } = req.query as Record<string, string>
    const skip = (parseInt(page) - 1) * parseInt(pageSize)
    const take = parseInt(pageSize)

    const where: any = {}
    if (status === 'suspended') where.isSuspended = true
    if (status === 'active') where.isSuspended = false
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
      ]
    }
    if (module) where.projects = { some: { serviceType: module } }
    if (accountType === 'PARTNER' || accountType === 'STANDARD') where.accountType = accountType

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: { projects: { select: { id: true, serviceType: true, status: true } } },
      }),
      prisma.user.count({ where }),
    ])

    // Estado de confirmación del correo (vive en auth.users de Supabase, no en public.users).
    const ids = users.map(u => u.id)
    const authRows = ids.length
      ? await prisma.$queryRaw<{ id: string; confirmed: boolean; confirmed_at: Date | null }[]>`select id::text as id, email_confirmed_at is not null as confirmed, email_confirmed_at as confirmed_at from auth.users where id::text = any(${ids})`
      : []
    const confirmedById = new Map(authRows.map(r => [r.id, r.confirmed]))
    const confirmedAtById = new Map(authRows.map(r => [r.id, r.confirmed_at]))

    res.json({
      users: users.map(u => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        phone: u.phone,
        isSuspended: u.isSuspended,
        createdAt: u.createdAt,
        projectCount: u.projects.length,
        modules: [...new Set(u.projects.map(p => p.serviceType))],
        accountType: u.accountType,
        maxProjects: u.maxProjects,
        partnerAgency: u.partnerAgency,
        emailConfirmed: confirmedById.get(u.id) ?? true,
        emailConfirmedAt: confirmedAtById.get(u.id) ?? null,
      })),
      total,
      page: parseInt(page),
      pageSize: take,
    })
  } catch (e: any) {
    console.error('[operations] error:', e)
    res.status(500).json({ error: 'Error interno' })
  }
})

router.get('/export', requireAdmin, async (req: Request, res: Response) => {
  try {
    const { module, status, search } = req.query as Record<string, string>
    const where: any = {}
    if (status === 'suspended') where.isSuspended = true
    if (status === 'active') where.isSuspended = false
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { fullName: { contains: search, mode: 'insensitive' } },
      ]
    }
    if (module) where.projects = { some: { serviceType: module } }

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { projects: { select: { serviceType: true } } },
    })

    const header = 'id,email,fullName,phone,isSuspended,createdAt,modules\n'
    const rows = users.map(u =>
      [u.id, u.email, u.fullName || '', u.phone || '', u.isSuspended, u.createdAt.toISOString(), [...new Set(u.projects.map(p => p.serviceType))].join('|')]
        .map(v => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    ).join('\n')

    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', 'attachment; filename="usuarios.csv"')
    res.send(header + rows)
  } catch (e: any) {
    console.error('[operations] error:', e)
    res.status(500).json({ error: 'Error interno' })
  }
})

router.get('/:id', requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string
    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        projects: { include: { subscription: true, reports: { orderBy: { createdAt: 'desc' }, take: 10 } } },
      },
    })
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' })
    res.json(user)
  } catch (e: any) {
    console.error('[operations] error:', e)
    res.status(500).json({ error: 'Error interno' })
  }
})

router.patch('/:id', requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string
    const parsed = updateUserSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' })

    const user = await prisma.user.update({ where: { id }, data: parsed.data })

    await prisma.auditLog.create({
      data: { userId: req.adminId!, event: 'admin_update_user', metadata: { targetUserId: id, changes: parsed.data } },
    })

    res.json(user)
  } catch (e: any) {
    console.error('[operations] error:', e)
    res.status(500).json({ error: 'Error interno' })
  }
})

const suspendSchema = z.object({ reason: z.string().min(1) })

router.post('/:id/suspend', requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string
    const parsed = suspendSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ error: 'Motivo de suspensión requerido' })

    const user = await prisma.user.update({
      where: { id },
      data: { isSuspended: true, suspendedAt: new Date(), suspendedReason: parsed.data.reason },
    })

    await prisma.auditLog.create({
      data: { userId: req.adminId!, event: 'admin_suspend_user', metadata: { targetUserId: id, reason: parsed.data.reason } },
    })

    res.json(user)
  } catch (e: any) {
    console.error('[operations] error:', e)
    res.status(500).json({ error: 'Error interno' })
  }
})

router.post('/:id/reactivate', requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string
    const user = await prisma.user.update({
      where: { id },
      data: { isSuspended: false, suspendedAt: null, suspendedReason: null },
    })

    await prisma.auditLog.create({
      data: { userId: req.adminId!, event: 'admin_reactivate_user', metadata: { targetUserId: id } },
    })

    res.json(user)
  } catch (e: any) {
    console.error('[operations] error:', e)
    res.status(500).json({ error: 'Error interno' })
  }
})

router.post('/:id/reset-password', requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string
    const user = await prisma.user.findUnique({ where: { id } })
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' })

    // generateLink solo crea el enlace (Supabase no envía correo con la API admin): lo enviamos nosotros.
    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email: user.email,
      options: { redirectTo: `${process.env.FRONTEND_URL}/reset-password` },
    })
    if (error) return res.status(500).json({ error: 'No se pudo generar el link de recuperación' })

    try {
      await sendPasswordResetEmail(user.email, user.fullName || user.email, data.properties.action_link)
    } catch (sendError) {
      console.error('[operations] error enviando correo de recuperación:', sendError)
      return res.status(502).json({ error: 'No se pudo enviar el correo de recuperación' })
    }

    await prisma.auditLog.create({
      data: { userId: req.adminId!, event: 'admin_reset_password', metadata: { targetUserId: id, email: user.email } },
    })

    res.json({ ok: true })
  } catch (e: any) {
    console.error('[operations] error:', e)
    res.status(500).json({ error: 'Error interno' })
  }
})

router.post('/:id/confirm-email', requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string
    const result = await confirmUserEmail(
      {
        findUser: uid => prisma.user.findUnique({ where: { id: uid }, select: { id: true, email: true } }),
        confirmAuthEmail: async uid => {
          const { error } = await supabaseAdmin.auth.admin.updateUserById(uid, { email_confirm: true })
          if (error) console.error('[operations] error confirmando correo en Supabase:', error)
          return { error }
        },
        audit: (event, metadata) => prisma.auditLog.create({ data: { userId: req.adminId!, event, metadata: metadata as any } }),
      },
      id,
    )
    res.status(result.status).json(result.body)
  } catch (e: any) {
    console.error('[operations] error:', e)
    res.status(500).json({ error: 'Error interno' })
  }
})

router.post('/:id/set-password', requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string
    const result = await setUserPassword(
      {
        findUser: uid => prisma.user.findUnique({ where: { id: uid }, select: { id: true, email: true } }),
        updateAuthPassword: async (uid, password) => {
          const { error } = await supabaseAdmin.auth.admin.updateUserById(uid, { password })
          if (error) console.error('[operations] error actualizando contraseña en Supabase:', error)
          return { error }
        },
        audit: (event, metadata) => prisma.auditLog.create({ data: { userId: req.adminId!, event, metadata: metadata as any } }),
      },
      id,
      req.body,
    )
    res.status(result.status).json(result.body)
  } catch (e: any) {
    console.error('[operations] error:', e)
    res.status(500).json({ error: 'Error interno' })
  }
})

router.delete('/:id', requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string
    const user = await prisma.user.findUnique({ where: { id } })
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado' })

    const subscriptionsWithStripe = await prisma.subscription.findMany({
      where: { userId: id, stripeSubscriptionId: { not: null } },
    })

    const cancelledStripeSubscriptionIds: string[] = []
    for (const sub of subscriptionsWithStripe) {
      try {
        await stripe.subscriptions.cancel(sub.stripeSubscriptionId!)
        cancelledStripeSubscriptionIds.push(sub.stripeSubscriptionId!)
      } catch (stripeError: any) {
        if (stripeError?.code === 'resource_missing') {
          console.warn('[operations] suscripción ya inexistente en Stripe, continuando:', sub.stripeSubscriptionId)
          continue
        }
        console.error('[operations] error cancelando suscripcion de Stripe al eliminar usuario:', stripeError)
        return res.status(500).json({ error: `No se pudo cancelar la suscripción de Stripe ${sub.stripeSubscriptionId} — la eliminación fue abortada. Revisa la suscripción manualmente e intenta de nuevo.` })
      }
    }

    let jobsRemoved = 0
    try {
      const projects = await prisma.project.findMany({ where: { userId: id }, select: { id: true } })
      if (projects.length > 0) {
        const projectIds = new Set(projects.map(p => p.id))
        const waiting = await reportQueue.getWaiting()
        const jobsToRemove = waiting.filter(job => projectIds.has(job.data?.projectId))
        for (const job of jobsToRemove) {
          await job.remove()
          jobsRemoved++
        }
      }
    } catch (queueError: any) {
      console.error('[operations] error limpiando cola de jobs al eliminar usuario:', queueError)
    }

    const reportsWithR2Keys = await prisma.report.findMany({
      where: { project: { userId: id }, r2Key: { not: null } },
      select: { r2Key: true },
    })

    await prisma.$transaction([
      prisma.user.delete({ where: { id } }),
      prisma.auditLog.create({
        data: { userId: req.adminId!, event: 'admin_delete_user', metadata: { targetUserId: id, email: user.email, jobsRemoved, cancelledStripeSubscriptionIds } },
      }),
    ])

    for (const report of reportsWithR2Keys) {
      try {
        await deleteFromR2(report.r2Key!)
      } catch (r2Error: any) {
        console.error('[operations] error borrando PDF de R2 tras eliminar usuario:', report.r2Key, r2Error)
      }
    }

    let authAccountDeleted = true
    try {
      const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(id)
      if (authError) {
        authAccountDeleted = false
        console.error('[operations] error eliminando cuenta de Supabase Auth tras eliminar usuario:', user.email, id, authError)
      }
    } catch (authError: any) {
      authAccountDeleted = false
      console.error('[operations] error eliminando cuenta de Supabase Auth tras eliminar usuario:', user.email, id, authError)
    }

    if (!authAccountDeleted) {
      await prisma.auditLog.create({
        data: { userId: req.adminId!, event: 'admin_delete_user_auth_cleanup_failed', metadata: { targetUserId: id, email: user.email } },
      })
    }

    res.json({
      ok: true,
      ...(authAccountDeleted ? {} : {
        warning: `El usuario se eliminó de la base de datos, pero la cuenta de Supabase Auth (${user.email}) no pudo eliminarse. Ese correo seguirá bloqueado para registro hasta que se borre manualmente en Supabase.`,
      }),
    })
  } catch (e: any) {
    console.error('[operations] error:', e)
    res.status(500).json({ error: 'Error interno' })
  }
})

export default router
