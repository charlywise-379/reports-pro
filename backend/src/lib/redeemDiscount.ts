// Registra el canje de un cupón de descuento cuando Stripe confirma el checkout (webhook checkout.session.completed).
// Stripe ya aplicó y limitó el descuento (max_redemptions del cupón), así que aquí solo se refleja la verdad en la
// base: nunca se rechaza. Es idempotente: PromoCodeRedemption.projectId es único, y un reintento del webhook no duplica.

export async function redeemDiscountCoupon(
  db: any,
  p: { promoCodeId: string; userId: string; projectId: string },
): Promise<'redeemed' | 'already'> {
  try {
    await db.$transaction(async (tx: any) => {
      await tx.promoCodeRedemption.create({ data: { promoCodeId: p.promoCodeId, userId: p.userId, projectId: p.projectId } })
      await tx.promoCode.update({ where: { id: p.promoCodeId }, data: { redemptionCount: { increment: 1 } } })
    })
  } catch (e: any) {
    if (e?.code === 'P2002') return 'already'
    throw e
  }
  // Ya usado: el usuario deja de tener el cupón pendiente (solo si sigue siendo ese mismo código).
  const promo = await db.promoCode.findUnique({ where: { id: p.promoCodeId }, select: { code: true } })
  if (promo?.code) {
    await db.user.updateMany({ where: { id: p.userId, pendingPromoCode: promo.code }, data: { pendingPromoCode: null } })
  }
  return 'redeemed'
}
