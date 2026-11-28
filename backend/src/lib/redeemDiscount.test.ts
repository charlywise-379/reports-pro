import { describe, it, expect, vi } from 'vitest'
import { redeemDiscountCoupon } from './redeemDiscount'

function fakeDb(opts: { dupRedemption?: boolean } = {}) {
  const tx = {
    promoCodeRedemption: {
      create: vi.fn(async () => { if (opts.dupRedemption) { const e: any = new Error('dup'); e.code = 'P2002'; throw e } }),
    },
    promoCode: { update: vi.fn(async () => ({})) },
  }
  const db: any = {
    $transaction: vi.fn(async (fn: any) => fn(tx)),
    promoCode: { findUnique: vi.fn(async () => ({ code: 'MITAD50' })) },
    user: { updateMany: vi.fn(async () => ({ count: 1 })) },
  }
  return { db, tx }
}

describe('redeemDiscountCoupon', () => {
  it('registra el canje, suma el uso y limpia el cupón pendiente del usuario', async () => {
    const { db, tx } = fakeDb()
    await expect(redeemDiscountCoupon(db, { promoCodeId: 'p1', userId: 'u1', projectId: 'pr1' })).resolves.toBe('redeemed')
    expect(tx.promoCodeRedemption.create).toHaveBeenCalledWith({ data: { promoCodeId: 'p1', userId: 'u1', projectId: 'pr1' } })
    expect(tx.promoCode.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { redemptionCount: { increment: 1 } } })
    expect(db.user.updateMany).toHaveBeenCalledWith({ where: { id: 'u1', pendingPromoCode: 'MITAD50' }, data: { pendingPromoCode: null } })
  })
  it('es idempotente: un reintento del webhook no cuenta dos veces', async () => {
    const { db, tx } = fakeDb({ dupRedemption: true })
    await expect(redeemDiscountCoupon(db, { promoCodeId: 'p1', userId: 'u1', projectId: 'pr1' })).resolves.toBe('already')
    expect(tx.promoCode.update).not.toHaveBeenCalled()
  })
})
