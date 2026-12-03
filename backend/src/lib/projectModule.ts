// Ayudas para rutas que, con varios módulos por usuario, no deben asumir "un proyecto por usuario".

export function isCompetitiveProject(p: { serviceType?: string | null } | null | undefined): boolean {
  return p?.serviceType === 'COMPETITIVE_INTELLIGENCE'
}

// Primer proyecto de Inteligencia Competitiva de una lista ya ordenada (otro módulo nunca es el "pendiente" de IC).
export function firstCompetitiveProjectId(projects: { id: string; serviceType?: string | null }[]): string | null {
  return projects.find(isCompetitiveProject)?.id ?? null
}

// El portal de Stripe se abre con la suscripción de pago del usuario, no con la del proyecto más reciente
// (que puede ser otro módulo o una empresa sin suscripción).
export function portalSubscriptionQuery(userId: string) {
  return {
    where: { userId, stripeSubscriptionId: { not: null } },
    orderBy: { createdAt: 'desc' as const },
  }
}
