import { Router, Request, Response } from 'express'
import { stripe } from '../lib/stripe'
import { prisma } from '../lib/prisma'
import { getPriceAmountUSD, resolvePriceId, configuredPriceIds } from '../lib/stripePriceMap'
import { requireAuth } from '../middleware/auth'
import { enqueueMailchimpSync } from '../lib/lifecycleQueue'
import { sanitizeBrowserContext } from '../lib/metaCapi'
import { sendFirstPaymentSubscribe } from '../lib/metaSubscribe'
import { getSecret } from '../lib/config'
import { resolveCheckoutProjectId } from '../lib/checkoutProject'
import { summarizePromoAccess } from '../lib/userPromoAccess'
import { evaluateDiscountCoupon, discountCheckoutParams } from '../lib/discountCoupon'
import { redeemDiscountCoupon } from '../lib/redeemDiscount'
import { reportQueue } from '../lib/queue'
import { hasConfiguredSetup } from '../lib/scheduleEligibility'
import { enqueueFirstPaidReport } from '../lib/firstPaidReport'

const router = Router()

// Encola el primer reporte completo tras confirmar el pago. Nunca lanza: un fallo aquí no debe
// romper el webhook ni la verificación del checkout (el usuario aún puede generarlo con el botón).
async function triggerFirstPaidReport(projectId: string, userId: string, subscriptionStatus: string): Promise<boolean> {
  try {
    const result = await enqueueFirstPaidReport(
      {
        isConfigured: async id => hasConfiguredSetup(
          await prisma.project.findUnique({ where: { id }, select: { competitiveSetup: { select: { companyName: true } } } }) as any,
        ),
        hasFullReport: async id => !!(await prisma.report.findFirst({ where: { projectId: id, status: 'COMPLETED' as any, isTeaser: false }, select: { id: true } })),
        hasGeneratingReport: async id => !!(await prisma.report.findFirst({ where: { projectId: id, status: 'GENERATING' as any }, select: { id: true } })),
        hasPendingJob: async id => {
          const jobs = [...(await reportQueue.getWaiting()), ...(await reportQueue.getActive()), ...(await reportQueue.getDelayed())]
          return jobs.some(j => j.data?.projectId === id)
        },
        enqueue: (id, uid, jobId) => reportQueue.add('generate-report', { projectId: id, userId: uid, trigger: 'manual' }, { jobId }),
      },
      { projectId, userId, subscriptionStatus },
    )
    console.log(`[FirstPaidReport] ${projectId}:`, JSON.stringify(result))
    return result.queued || result.reason === 'already_generating'
  } catch (e: any) {
    console.error('[FirstPaidReport] Error encolando el primer reporte:', e.message)
    return false
  }
}

// POST /api/stripe/create-checkout-session
router.post('/create-checkout-session', async (req: Request, res: Response) => {
  try {
    const { userId, planKey, billingCycle, skipTrial, projectId: requestedProjectId } = req.body

    // TODO(compat): quitar tras un release — frontends viejos mandan priceId
    const legacyPriceId = !planKey && typeof req.body.priceId === 'string' && configuredPriceIds().includes(req.body.priceId)
      ? req.body.priceId as string
      : undefined

    if (!userId || (!planKey && !legacyPriceId)) {
      return res.status(400).json({ error: 'userId y planKey requeridos' })
    }

    // El navegador elige plan y ciclo; el priceId lo decide el backend con
    // las llaves vigentes. Solo se tolera un priceId legado si es uno configurado.
    const priceId = legacyPriceId ?? resolvePriceId(String(planKey), String(billingCycle || 'monthly'))
    if (!priceId) {
      return res.status(400).json({ error: 'Plan no válido' })
    }

    // Las cuentas PARTNER nunca tocan Stripe — acceso total sin costo, sin checkout real.
    const requestingUser = await (prisma.user as any).findUnique({ where: { id: userId } })
    if (requestingUser?.accountType === 'PARTNER') {
      return res.status(403).json({ error: 'Las cuentas asociadas no requieren suscripción — tienen acceso total sin costo.' })
    }

    // Buscar proyecto del usuario
    // Proyecto a cobrar: el que pide el cliente (validado) o, sin projectId, el primero del usuario.
    // TODO(fuera de alcance): esta ruta no exige autenticación y confía en el userId del cuerpo; ya era así.
    const userProjects = await (prisma.project as any).findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    })
    const resolved = resolveCheckoutProjectId(userProjects, requestedProjectId)
    if (!resolved.ok) return res.status(resolved.status).json({ error: resolved.error })
    const project = { id: resolved.projectId }

    // Buscar o crear customer en Stripe
    let customerId: string
    const existingSub = await prisma.subscription.findFirst({ where: { projectId: project.id } })

    if (existingSub?.stripeCustomerId) {
      customerId = existingSub.stripeCustomerId
    } else {
      const user = await (prisma.user as any).findUnique({ where: { id: userId } })
      const customer = await stripe.customers.create({
        email: user?.email || '',
        metadata: { userId, projectId: project.id }
      })
      customerId = customer.id
    }

    const FRONTEND_URL = process.env.FRONTEND_URL || 'https://reports-pro.vercel.app'

    // Verificar si el usuario ya uso su trial
    const existingSubCheck = await (prisma.subscription as any).findFirst({ where: { projectId: project.id } })
    const yaUsoTrial = existingSubCheck?.stripeSubscriptionId != null

    const redemptions = await (prisma as any).promoCodeRedemption.findMany({
      where: { userId },
      include: { promoCode: { select: { type: true } } },
    })
    const { hasFullAccessPromo } = summarizePromoAccess(redemptions.map((r: any) => ({ type: r.promoCode?.type })))

    // ── Cupón de descuento pendiente (se capturó en /register) ──────────────────────────────
    let discountPromo: any = null
    let discountParams: ReturnType<typeof discountCheckoutParams> | null = null
    const pendingCode = typeof requestingUser?.pendingPromoCode === 'string' ? requestingUser.pendingPromoCode.trim().toUpperCase() : ''
    if (pendingCode) {
      const promo = await (prisma as any).promoCode.findUnique({ where: { code: pendingCode } })
      if (promo?.type === 'DISCOUNT') {
        const priorPaid = await (prisma.subscription as any).findFirst({ where: { userId, stripeSubscriptionId: { not: null } }, select: { id: true } })
        const check = evaluateDiscountCoupon(promo, {
          planKey: String(planKey || ''),
          billingCycle: String(billingCycle || 'monthly'),
          isReturningCustomer: !!priorPaid || redemptions.some((r: any) => r.promoCode?.type === 'DISCOUNT'),
        })
        if (check.ok) {
          discountPromo = promo
          discountParams = discountCheckoutParams(promo, { yaUsoTrial, skipTrial: !!skipTrial, hasFullAccessPromo })
        } else if (check.reason === 'plan_not_allowed' || check.reason === 'cycle_not_allowed') {
          // Corregible por la persona (elegir otro plan o ciclo): se avisa en vez de cobrar sin descuento.
          return res.status(400).json({ error: check.message, couponNotApplied: check.reason })
        } else {
          // Vencido, agotado, inactivo o para clientes nuevos: ya no sirve; se continúa sin descuento y se limpia.
          console.log(`[Checkout] Cupón ${pendingCode} no aplicado: ${check.reason}`)
          await prisma.user.updateMany({ where: { id: userId, pendingPromoCode: pendingCode }, data: { pendingPromoCode: null } })
        }
      }
    }
    const trialDays = discountParams ? discountParams.trialDays : (yaUsoTrial || skipTrial || hasFullAccessPromo ? undefined : 7)

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: 'subscription',
      ...(discountParams ? { discounts: discountParams.discounts } : {}),
      subscription_data: {
        ...(trialDays ? { trial_period_days: trialDays } : {}),
        // meta_*: cookies del píxel, IP y navegador del checkout, para el evento Subscribe del servidor (metaSubscribe.ts).
        metadata: {
          userId, projectId: project.id, billingCycle: billingCycle || 'monthly',
          ...(discountPromo ? { promoCodeId: discountPromo.id } : {}),
          ...sanitizeBrowserContext({ fbp: req.body.metaFbp, fbc: req.body.metaFbc, ip: req.ip, ua: req.headers['user-agent'] }),
        }
      },
      success_url: `${FRONTEND_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${FRONTEND_URL}/checkout/cancel`,
      metadata: { userId, projectId: project.id, ...(discountPromo ? { promoCodeId: discountPromo.id } : {}) }
    })

    res.json({ url: session.url })
  } catch (e: any) {
    res.status(500).json({ error: e.message })
  }
})

// POST /api/stripe/webhook
router.post('/webhook', async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'] as string
  let event: any

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      getSecret('STRIPE_WEBHOOK_SECRET') || ''
    )
  } catch (e: any) {
    return res.status(400).json({ error: `Webhook error: ${e.message}` })
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object
        const { userId, projectId } = session.metadata
        const sub = await stripe.subscriptions.retrieve(session.subscription)

        // Obtener frecuencia del proyecto para el campo requerido
        const proj = await (prisma.project as any).findUnique({ where: { id: projectId } })
        const freq = proj?.frequency || 'WEEKLY'

        const priceId = sub.items.data[0].price.id
        const trialEnd = sub.trial_end ? new Date(sub.trial_end * 1000) : null
        // Cast: los tipos del SDK de Stripe corresponden a una apiVersion más
        // reciente que la fijada ('2024-06-20'), donde current_period_end
        // sigue viniendo en el nivel superior de la Subscription.
        const currentPeriodEnd = (sub as any).current_period_end ? new Date((sub as any).current_period_end * 1000) : null
        const cancelAtPeriodEnd = sub.cancel_at_period_end ?? false
        const localStatus = sub.status === 'active' ? 'ACTIVE' : 'TRIALING'

        await prisma.subscription.upsert({
          where: { projectId },
          create: {
            projectId,
            userId,
            stripeCustomerId: session.customer,
            stripeSubscriptionId: session.subscription,
            stripePriceId: priceId,
            status: localStatus as any,
            frequency: freq,
            pricePerMonth: getPriceAmountUSD(priceId),
            trialEndsAt: trialEnd,
            stripeCurrentPeriodEnd: currentPeriodEnd,
            cancelAtPeriodEnd,
          },
          update: {
            stripeCustomerId: session.customer,
            stripeSubscriptionId: session.subscription,
            stripePriceId: priceId,
            status: localStatus as any,
            pricePerMonth: getPriceAmountUSD(priceId),
            trialEndsAt: trialEnd,
            stripeCurrentPeriodEnd: currentPeriodEnd,
            cancelAtPeriodEnd,
          }
        })

        await (prisma.project as any).update({
          where: { id: projectId },
          data: { status: localStatus === 'ACTIVE' ? 'ACTIVE' : 'TRIAL' }
        })
        // Cupón de descuento aplicado en este checkout: se registra el canje (idempotente ante reintentos del webhook).
        if (session.metadata?.promoCodeId) {
          try {
            const r = await redeemDiscountCoupon(prisma, { promoCodeId: session.metadata.promoCodeId, userId, projectId })
            console.log(`[Checkout] Canje del cupón ${session.metadata.promoCodeId}: ${r}`)
          } catch (e: any) {
            console.error('[Checkout] No se pudo registrar el canje del cupón:', e.message)
          }
        }
        await triggerFirstPaidReport(projectId, userId, sub.status)
        break
      }

      case 'customer.subscription.updated': {
        const sub = event.data.object
        const projectId = sub.metadata?.projectId
        if (!projectId) break

        const updateData: any = {
          status: sub.status.toUpperCase(),
        }
        // El payload del webhook usa la apiVersion del endpoint (no la del SDK):
        // desde 2025-03-31 current_period_end vive en cada item, no en la raíz.
        const periodEnd = (sub as any).current_period_end ?? (sub as any).items?.data?.[0]?.current_period_end
        if (periodEnd) {
          updateData.stripeCurrentPeriodEnd = new Date(periodEnd * 1000)
        }
        updateData.cancelAtPeriodEnd = sub.cancel_at_period_end ?? false

        await (prisma.subscription as any).updateMany({
          where: { stripeSubscriptionId: sub.id },
          data: updateData
        })

        if (sub.status === 'active') {
          await (prisma.project as any).update({
            where: { id: projectId },
            data: { status: 'ACTIVE' },
          })
        }
        break
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object
        await (prisma.subscription as any).updateMany({
          where: { stripeSubscriptionId: sub.id },
          data: { status: 'CANCELLED' }
        })

        const delSub = await (prisma.subscription as any).findFirst({
          where: { stripeSubscriptionId: sub.id },
          select: { userId: true, user: { select: { accountType: true } } },
        })
        if (delSub?.userId && delSub.user?.accountType !== 'PARTNER') {
          await enqueueMailchimpSync(delSub.userId, 'cancelled')
        }
        break
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object
        await (prisma.subscription as any).updateMany({
          where: { stripeSubscriptionId: invoice.subscription },
          data: { status: 'PAST_DUE' }
        })
        break
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object
        await (prisma.subscription as any).updateMany({
          where: { stripeSubscriptionId: invoice.subscription },
          data: { status: 'ACTIVE' }
        })

        if ((invoice.amount_paid ?? 0) > 0) {
          const paidSub = await (prisma.subscription as any).findFirst({
            where: { stripeSubscriptionId: invoice.subscription },
            select: { userId: true, user: { select: { accountType: true } } },
          })
          if (paidSub?.userId && paidSub.user?.accountType !== 'PARTNER') {
            await enqueueMailchimpSync(paidSub.userId, 'paid')
          }
          // Meta Conversions API: Subscribe en el primer cobro real (incluido el de fin de prueba).
          await sendFirstPaymentSubscribe(invoice)
        }
        break
      }
    }

    res.json({ received: true })
  } catch (e: any) {
    res.status(500).json({ error: e.message })
  }
})

// POST /api/stripe/portal — genera link al portal de Stripe para gestionar suscripcion
router.post('/portal', requireAuth, async (req: Request, res: Response) => {
  try {
    const { userId } = req.body
    if (!userId) return res.status(400).json({ error: 'userId requerido' })
    if (userId !== req.userId) {
      return res.status(403).json({ error: 'No tienes permiso para acceder a esta suscripción' })
    }

    const project = await (prisma.project as any).findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    })
    if (!project) return res.status(404).json({ error: 'Proyecto no encontrado' })

    const sub = await (prisma.subscription as any).findFirst({
      where: { projectId: project.id }
    })
    if (!sub?.stripeSubscriptionId) {
      return res.status(400).json({ error: 'No tienes una suscripcion activa en Stripe' })
    }

    // Obtener customerId desde Stripe usando el subscriptionId
    const stripeSub = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId)
    const customerId = stripeSub.customer as string

    const FRONTEND_URL = process.env.FRONTEND_URL || 'https://reports-pro.vercel.app'

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${FRONTEND_URL}/dashboard`,
    })

    res.json({ url: portalSession.url })
  } catch (e: any) {
    res.status(500).json({ error: e.message })
  }
})



// GET /api/stripe/verify-session/:sessionId — fallback cuando webhook tarda
router.get('/verify-session/:sessionId', async (req: Request, res: Response) => {
  try {
    const sessionId = req.params.sessionId as string
    const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['subscription'] })
    if (session.payment_status !== 'paid' && session.status !== 'complete') {
      return res.json({ ready: false, status: session.status })
    }
    const meta = session.metadata as any
    const userId = meta?.userId
    const projectId = meta?.projectId
    if (!userId || !projectId) return res.json({ ready: false, reason: 'no_metadata' })
    const sub = session.subscription as any
    if (!sub || typeof sub === 'string') return res.json({ ready: false, reason: 'no_subscription' })
    const proj = await (prisma.project as any).findUnique({ where: { id: projectId } })
    const freq = proj?.frequency || 'WEEKLY'
    const localStatus = sub.status === 'active' ? 'ACTIVE' : 'TRIALING'
    await (prisma.subscription as any).upsert({
      where: { projectId },
      create: {
        projectId, userId,
        stripeCustomerId: session.customer,
        stripeSubscriptionId: sub.id,
        stripePriceId: sub.items?.data[0]?.price?.id || '',
        status: localStatus, frequency: freq,
        pricePerMonth: getPriceAmountUSD(sub.items?.data[0]?.price?.id),
        trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
        stripeCurrentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000) : null,
        cancelAtPeriodEnd: sub.cancel_at_period_end ?? false,
      },
      update: {
        stripeCustomerId: session.customer,
        stripeSubscriptionId: sub.id,
        stripePriceId: sub.items?.data[0]?.price?.id || '',
        status: localStatus,
        trialEndsAt: sub.trial_end ? new Date(sub.trial_end * 1000) : undefined,
        stripeCurrentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000) : null,
        cancelAtPeriodEnd: sub.cancel_at_period_end ?? false,
      }
    })
    await (prisma.project as any).update({ where: { id: projectId }, data: { status: localStatus === 'ACTIVE' ? 'ACTIVE' : 'TRIAL' } })
    console.log('[VerifySession] OK:', projectId)
    const firstReportPending = await triggerFirstPaidReport(projectId, userId, sub.status)
    // Para el píxel de Meta (Subscribe): lo cobrado en este checkout (0 si inicia prueba) y su moneda reales de
    // Stripe. LTV estimado: 6 meses para planes mensuales; el año completo para anuales.
    const amount = typeof session.amount_total === 'number' ? Math.round(session.amount_total) / 100 : null
    const interval = sub.items?.data[0]?.price?.recurring?.interval
    const predictedLtv = amount === null ? null : interval === 'year' ? amount : Math.round(amount * 6 * 100) / 100
    res.json({ ready: true, projectId, status: sub.status, firstReportPending, amount, currency: session.currency ? session.currency.toUpperCase() : null, predictedLtv })
  } catch (e: any) {
    res.status(500).json({ error: e.message })
  }
})

export default router
