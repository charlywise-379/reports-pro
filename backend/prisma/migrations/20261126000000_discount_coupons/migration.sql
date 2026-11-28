-- Cupones de descuento (primer cobro): nuevo tipo de código y sus condiciones configurables.
ALTER TYPE "PromoCodeType" ADD VALUE 'DISCOUNT';

ALTER TABLE "promo_codes"
  ADD COLUMN "percentOff" INTEGER,
  ADD COLUMN "keepTrial" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "allowedPlans" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "allowedCycles" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "firstTimeOnly" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "stripeCouponId" TEXT;
