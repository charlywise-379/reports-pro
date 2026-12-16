import { describe, it, expect } from 'vitest'
import { sanitizeCampaign } from './campaignMeta'

describe('sanitizeCampaign', () => {
  it('conserva solo utm_* / gclid / fbclid válidos', () => {
    expect(sanitizeCampaign({ utm_source: 'meta', utm_campaign: 'lanzamiento', gclid: 'G1', fbclid: 'F1', otro: 'x', email: 'a@b.com' }))
      .toEqual({ utm_source: 'meta', utm_campaign: 'lanzamiento', gclid: 'G1', fbclid: 'F1' })
  })
  it('descarta valores no string, vacíos, con caracteres raros y recorta a 200', () => {
    expect(sanitizeCampaign({ utm_source: 5, utm_medium: '', utm_term: '<b>', utm_content: 'a'.repeat(300) }))
      .toEqual({ utm_content: 'a'.repeat(200) })
  })
  it('entradas inválidas devuelven vacío', () => {
    expect(sanitizeCampaign(null)).toEqual({})
    expect(sanitizeCampaign('x')).toEqual({})
    expect(sanitizeCampaign([1])).toEqual({})
  })
})
