// Cupones de descuento (primer cobro). Reglas puras, sin Stripe ni base de datos, para poder probarlas.
// El descuento real lo aplica Stripe (cupón duration 'once': se consume en la primera factura con monto, no en la
// factura de $0 de la prueba — verificado en modo test). Aquí solo se decide si un cupón aplica y con qué parámetros.

export const PLAN_KEYS = ['monthly', 'biweekly', 'weekly', 'daily'] as const
export const BILLING_CYCLES = ['monthly', 'annual'] as const

export type DiscountPromo = {
  id: string
  code: string
  type: string
  active: boolean
  expiresAt: Date | null
  redemptionCount: number
  maxRedemptions: number
  percentOff: number | null
  keepTrial: boolean
  allowedPlans: string[]
  allowedCycles: string[]
  firstTimeOnly: boolean
  stripeCouponId: string | null
}

export type CouponFailure =
  | 'inactive' | 'expired' | 'exhausted' | 'plan_not_allowed' | 'cycle_not_allowed' | 'not_first_time' | 'misconfigured'

export type CouponCheck = { ok: true } | { ok: false; reason: CouponFailure; message: string }

const MESSAGES: Record<CouponFailure, string> = {
  inactive: 'El cupón no está activo',
  expired: 'El cupón ya venció',
  exhausted: 'El cupón ya alcanzó su límite de usos',
  plan_not_allowed: 'El cupón no aplica al plan elegido',
  cycle_not_allowed: 'El cupón solo aplica a otro ciclo de pago',
  not_first_time: 'El cupón es solo para clientes nuevos',
  misconfigured: 'El cupón no está disponible',
}

const fail = (reason: CouponFailure): CouponCheck => ({ ok: false, reason, message: MESSAGES[reason] })

export function evaluateDiscountCoupon(
  promo: DiscountPromo,
  ctx: { planKey: string; billingCycle: string; isReturningCustomer: boolean; now?: Date },
): CouponCheck {
  if (promo.type !== 'DISCOUNT' || !promo.stripeCouponId || !promo.percentOff) return fail('misconfigured')
  if (!promo.active) return fail('inactive')
  const now = ctx.now ?? new Date()
  if (promo.expiresAt && new Date(promo.expiresAt) <= now) return fail('expired')
  if (promo.redemptionCount >= promo.maxRedemptions) return fail('exhausted')
  if (promo.allowedPlans.length > 0 && !promo.allowedPlans.includes(ctx.planKey)) return fail('plan_not_allowed')
  if (promo.allowedCycles.length > 0 && !promo.allowedCycles.includes(ctx.billingCycle)) return fail('cycle_not_allowed')
  if (promo.firstTimeOnly && ctx.isReturningCustomer) return fail('not_first_time')
  return { ok: true }
}

/** Parámetros de Stripe Checkout: cupón y días de prueba. La prueba de 7 días sigue la regla existente del checkout. */
export function discountCheckoutParams(
  promo: Pick<DiscountPromo, 'stripeCouponId' | 'keepTrial'>,
  state: { yaUsoTrial: boolean; skipTrial: boolean; hasFullAccessPromo: boolean },
): { discounts: { coupon: string }[]; trialDays: number | undefined } {
  const trialAllowed = promo.keepTrial && !state.yaUsoTrial && !state.skipTrial && !state.hasFullAccessPromo
  return { discounts: [{ coupon: promo.stripeCouponId as string }], trialDays: trialAllowed ? 7 : undefined }
}

export type DiscountConfig = {
  percentOff: number
  allowedPlans: string[]
  allowedCycles: string[]
  keepTrial: boolean
  firstTimeOnly: boolean
}

export function validateDiscountConfig(input: {
  percentOff?: unknown; allowedPlans?: unknown; allowedCycles?: unknown; keepTrial?: unknown; firstTimeOnly?: unknown
}): { ok: true; value: DiscountConfig } | { ok: false; error: string } {
  const pct = input.percentOff
  if (typeof pct !== 'number' || !Number.isInteger(pct) || pct < 1 || pct > 100) {
    return { ok: false, error: 'El porcentaje de descuento debe ser un entero entre 1 y 100' }
  }
  const list = (v: unknown): string[] | null => (v === undefined || v === null ? [] : Array.isArray(v) && v.every(x => typeof x === 'string') ? (v as string[]) : null)
  const plans = list(input.allowedPlans)
  const cycles = list(input.allowedCycles)
  if (!plans || !plans.every(p => (PLAN_KEYS as readonly string[]).includes(p))) return { ok: false, error: 'Plan no válido en la lista de planes permitidos' }
  if (!cycles || !cycles.every(c => (BILLING_CYCLES as readonly string[]).includes(c))) return { ok: false, error: 'Ciclo de pago no válido' }
  return {
    ok: true,
    value: {
      percentOff: pct,
      allowedPlans: plans,
      allowedCycles: cycles,
      keepTrial: input.keepTrial === undefined ? true : input.keepTrial === true,
      firstTimeOnly: input.firstTimeOnly === undefined ? true : input.firstTimeOnly === true,
    },
  }
}
