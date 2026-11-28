import { Router, Request, Response } from 'express'
import { prisma } from '../../lib/prisma'
import { requireAdmin } from '../../middleware/requireAdmin'
import { stripe } from '../../lib/stripe'
import { validateDiscountConfig } from '../../lib/discountCoupon'

const router = Router()

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function generateCode(length = 8): string {
  let code = ''
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  }
  return code
}

// GET /api/operations/promo-codes
router.get('/', requireAdmin, async (req: Request, res: Response) => {
  try {
    const codes = await (prisma as any).promoCode.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        createdByAdmin: { select: { fullName: true, email: true } },
        _count: { select: { redemptions: true } },
      },
    })
    res.json({
      codes: codes.map((c: any) => ({
        id: c.id,
        code: c.code,
        type: c.type,
        trialDays: c.trialDays,
        maxRedemptions: c.maxRedemptions,
        redemptionCount: c.redemptionCount,
        active: c.active,
        expiresAt: c.expiresAt,
        percentOff: c.percentOff,
        keepTrial: c.keepTrial,
        allowedPlans: c.allowedPlans,
        allowedCycles: c.allowedCycles,
        firstTimeOnly: c.firstTimeOnly,
        createdAt: c.createdAt,
        createdByAdminName: c.createdByAdmin?.fullName || c.createdByAdmin?.email || 'N/A',
      })),
    })
  } catch (e: any) {
    res.status(500).json({ error: e.message })
  }
})

// POST /api/operations/promo-codes
router.post('/', requireAdmin, async (req: Request, res: Response) => {
  try {
    const { code, trialDays, maxRedemptions, expiresAt, type } = req.body
    const finalType = type === 'FULL_ACCESS_NO_TRIAL' || type === 'DISCOUNT' ? type : 'STANDARD'

    // Cupón de descuento: se valida la configuración y se crea el cupón en Stripe (50 % del primer cobro, 'once').
    let discount: ReturnType<typeof validateDiscountConfig> | null = null
    if (finalType === 'DISCOUNT') {
      discount = validateDiscountConfig(req.body)
      if (!discount.ok) return res.status(400).json({ error: discount.error })
      if (expiresAt && Number.isNaN(new Date(expiresAt).getTime())) return res.status(400).json({ error: 'Fecha de vencimiento no válida' })
    }

    const wasProvided = typeof code === 'string' && code.trim().length > 0
    let finalCode = wasProvided ? code.trim().toUpperCase() : generateCode()
    const finalMax = Number(maxRedemptions) || 1

    let created: any = null
    let stripeCouponId: string | null = null
    for (let attempt = 0; attempt < 3 && !created; attempt++) {
      try {
        if (discount && discount.ok && !stripeCouponId) {
          const coupon = await stripe.coupons.create({
            name: `Cupón ${finalCode}`.slice(0, 40),
            percent_off: discount.value.percentOff,
            duration: 'once',
            max_redemptions: finalMax,
            ...(expiresAt ? { redeem_by: Math.floor(new Date(expiresAt).getTime() / 1000) } : {}),
            metadata: { promoCode: finalCode },
          })
          stripeCouponId = coupon.id
        }
        created = await (prisma as any).promoCode.create({
          data: {
            code: finalCode,
            createdByAdminId: req.adminId!,
            trialDays: Number(trialDays) || 7,
            maxRedemptions: finalMax,
            expiresAt: expiresAt ? new Date(expiresAt) : null,
            type: finalType,
            ...(discount && discount.ok ? { ...discount.value, stripeCouponId } : {}),
          },
        })
      } catch (e: any) {
        if (e.code === 'P2002' && !wasProvided) {
          // Colision de codigo autogenerado — reintentar con uno nuevo
          finalCode = generateCode()
          if (stripeCouponId) { await stripe.coupons.del(stripeCouponId).catch(() => {}); stripeCouponId = null }
          continue
        }
        // El cupón de Stripe no debe quedar huérfano si no se pudo guardar el código.
        if (stripeCouponId) await stripe.coupons.del(stripeCouponId).catch(() => {})
        throw e
      }
    }

    if (!created) return res.status(409).json({ error: 'No se pudo generar un codigo unico, intenta de nuevo' })

    await prisma.auditLog.create({
      data: { userId: req.adminId!, event: 'admin_create_promo_code', metadata: { promoCodeId: created.id, code: created.code, maxRedemptions: created.maxRedemptions, type: created.type, ...(discount && discount.ok ? { percentOff: discount.value.percentOff, stripeCouponId } : {}) } },
    })

    res.status(201).json({ success: true, code: created })
  } catch (e: any) {
    if (e.code === 'P2002') {
      return res.status(409).json({ error: 'Ese codigo ya existe' })
    }
    res.status(500).json({ error: e.message })
  }
})

// PATCH /api/operations/promo-codes/:id/toggle
router.patch('/:id/toggle', requireAdmin, async (req: Request, res: Response) => {
  try {
    const existing = await (prisma as any).promoCode.findUnique({ where: { id: req.params.id } })
    if (!existing) return res.status(404).json({ error: 'Codigo no encontrado' })

    const updated = await (prisma as any).promoCode.update({
      where: { id: req.params.id },
      data: { active: !existing.active },
    })

    await prisma.auditLog.create({
      data: { userId: req.adminId!, event: 'admin_toggle_promo_code', metadata: { promoCodeId: updated.id, code: updated.code, active: updated.active } },
    })

    res.json({ success: true, active: updated.active })
  } catch (e: any) {
    res.status(500).json({ error: e.message })
  }
})

export default router
