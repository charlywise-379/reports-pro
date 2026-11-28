import { describe, it, expect } from 'vitest'
import { evaluateDiscountCoupon, discountCheckoutParams, validateDiscountConfig } from './discountCoupon'

const NOW = new Date('2026-11-26T12:00:00Z')
const base = {
  id: 'p1', code: 'MITAD50', type: 'DISCOUNT', active: true, expiresAt: null as Date | null,
  redemptionCount: 0, maxRedemptions: 10, percentOff: 50, keepTrial: true,
  allowedPlans: [] as string[], allowedCycles: [] as string[], firstTimeOnly: true, stripeCouponId: 'cpn_1',
}
const ctx = { planKey: 'monthly', billingCycle: 'monthly', isReturningCustomer: false, now: NOW }

describe('evaluateDiscountCoupon', () => {
  it('acepta un cupón vigente para un cliente nuevo', () => {
    expect(evaluateDiscountCoupon(base, ctx)).toEqual({ ok: true })
  })
  it('rechaza inactivo, vencido y agotado', () => {
    expect(evaluateDiscountCoupon({ ...base, active: false }, ctx)).toMatchObject({ ok: false, reason: 'inactive' })
    expect(evaluateDiscountCoupon({ ...base, expiresAt: new Date('2026-11-01') }, ctx)).toMatchObject({ ok: false, reason: 'expired' })
    expect(evaluateDiscountCoupon({ ...base, redemptionCount: 10 }, ctx)).toMatchObject({ ok: false, reason: 'exhausted' })
  })
  it('respeta la lista de planes; vacía = todos', () => {
    const only = { ...base, allowedPlans: ['monthly'] }
    expect(evaluateDiscountCoupon(only, ctx).ok).toBe(true)
    expect(evaluateDiscountCoupon(only, { ...ctx, planKey: 'weekly' })).toMatchObject({ ok: false, reason: 'plan_not_allowed' })
  })
  it('respeta el ciclo de pago; vacío = todos', () => {
    const only = { ...base, allowedCycles: ['monthly'] }
    expect(evaluateDiscountCoupon(only, { ...ctx, billingCycle: 'annual' })).toMatchObject({ ok: false, reason: 'cycle_not_allowed' })
    expect(evaluateDiscountCoupon(base, { ...ctx, billingCycle: 'annual' }).ok).toBe(true)
  })
  it('solo clientes nuevos: rechaza a quien ya pagó o usó un descuento', () => {
    expect(evaluateDiscountCoupon(base, { ...ctx, isReturningCustomer: true })).toMatchObject({ ok: false, reason: 'not_first_time' })
    expect(evaluateDiscountCoupon({ ...base, firstTimeOnly: false }, { ...ctx, isReturningCustomer: true }).ok).toBe(true)
  })
  it('rechaza un cupón mal configurado (sin cupón de Stripe o sin porcentaje)', () => {
    expect(evaluateDiscountCoupon({ ...base, stripeCouponId: null }, ctx)).toMatchObject({ ok: false, reason: 'misconfigured' })
    expect(evaluateDiscountCoupon({ ...base, percentOff: null }, ctx)).toMatchObject({ ok: false, reason: 'misconfigured' })
  })
  it('un código que no es de descuento no aplica', () => {
    expect(evaluateDiscountCoupon({ ...base, type: 'STANDARD' }, ctx)).toMatchObject({ ok: false, reason: 'misconfigured' })
  })
})

describe('discountCheckoutParams', () => {
  const state = { yaUsoTrial: false, skipTrial: false, hasFullAccessPromo: false }
  it('conserva la prueba de 7 días y aplica el cupón de Stripe', () => {
    expect(discountCheckoutParams(base, state)).toEqual({ discounts: [{ coupon: 'cpn_1' }], trialDays: 7 })
  })
  it('keepTrial = false: cobra desde el día 1 con descuento, sin prueba', () => {
    expect(discountCheckoutParams({ ...base, keepTrial: false }, state)).toEqual({ discounts: [{ coupon: 'cpn_1' }], trialDays: undefined })
  })
  it('no da prueba si ya la usó, la omitió o tiene acceso completo', () => {
    expect(discountCheckoutParams(base, { ...state, yaUsoTrial: true }).trialDays).toBeUndefined()
    expect(discountCheckoutParams(base, { ...state, skipTrial: true }).trialDays).toBeUndefined()
    expect(discountCheckoutParams(base, { ...state, hasFullAccessPromo: true }).trialDays).toBeUndefined()
  })
})

describe('validateDiscountConfig', () => {
  it('normaliza una configuración válida', () => {
    expect(validateDiscountConfig({ percentOff: 50, allowedPlans: ['monthly'], allowedCycles: ['monthly'] }))
      .toEqual({ ok: true, value: { percentOff: 50, allowedPlans: ['monthly'], allowedCycles: ['monthly'], keepTrial: true, firstTimeOnly: true } })
  })
  it('exige un porcentaje entero entre 1 y 100', () => {
    for (const bad of [0, 101, 12.5, -5, 'abc', undefined]) {
      expect(validateDiscountConfig({ percentOff: bad as any }).ok).toBe(false)
    }
  })
  it('rechaza planes y ciclos desconocidos', () => {
    expect(validateDiscountConfig({ percentOff: 50, allowedPlans: ['gold'] }).ok).toBe(false)
    expect(validateDiscountConfig({ percentOff: 50, allowedCycles: ['weekly'] }).ok).toBe(false)
  })
  it('respeta keepTrial y firstTimeOnly explícitos', () => {
    expect(validateDiscountConfig({ percentOff: 30, keepTrial: false, firstTimeOnly: false }))
      .toMatchObject({ ok: true, value: { keepTrial: false, firstTimeOnly: false } })
  })
})
