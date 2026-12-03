import { describe, it, expect } from 'vitest'
import { isCompetitiveProject, firstCompetitiveProjectId, portalSubscriptionQuery } from './projectModule'

describe('isCompetitiveProject', () => {
  it('solo los proyectos de Inteligencia Competitiva', () => {
    expect(isCompetitiveProject({ serviceType: 'COMPETITIVE_INTELLIGENCE' })).toBe(true)
    expect(isCompetitiveProject({ serviceType: 'CYBERSECURITY_RADAR' })).toBe(false)
    expect(isCompetitiveProject(null)).toBe(false)
  })
})

describe('firstCompetitiveProjectId', () => {
  it('ignora otro módulo aunque sea el más reciente', () => {
    const projects = [
      { id: 'radar', serviceType: 'CYBERSECURITY_RADAR' },
      { id: 'ic', serviceType: 'COMPETITIVE_INTELLIGENCE' },
    ]
    expect(firstCompetitiveProjectId(projects)).toBe('ic')
  })
  it('null si el usuario no tiene proyecto de IC', () => {
    expect(firstCompetitiveProjectId([{ id: 'radar', serviceType: 'CYBERSECURITY_RADAR' }])).toBeNull()
    expect(firstCompetitiveProjectId([])).toBeNull()
  })
})

describe('portalSubscriptionQuery', () => {
  it('busca la suscripción con Stripe del usuario, no la del proyecto más reciente', () => {
    expect(portalSubscriptionQuery('u1')).toEqual({
      where: { userId: 'u1', stripeSubscriptionId: { not: null } },
      orderBy: { createdAt: 'desc' },
    })
  })
})
