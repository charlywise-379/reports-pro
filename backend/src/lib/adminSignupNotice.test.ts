import { describe, it, expect } from 'vitest'
import { buildSignupNoticeEmail, selectConfirmedToNotify, CONFIRMED_NOTICE_WINDOW_HOURS, type ConfirmedCandidate } from './adminSignupNotice'

const now = new Date('2026-12-23T18:00:00Z')
const minAgo = (m: number) => new Date(now.getTime() - m * 60_000)
const cand = (o: Partial<ConfirmedCandidate> = {}): ConfirmedCandidate => ({ id: 'u1', confirmedAt: minAgo(5), alreadyNotified: false, ...o })

describe('selectConfirmedToNotify', () => {
  it('avisa de quien confirmó dentro de la ventana y aún no fue avisado', () => {
    expect(selectConfirmedToNotify([cand()], now)).toHaveLength(1)
  })
  it('no avisa de confirmaciones viejas (evita ráfaga al desplegar)', () => {
    const old = minAgo(CONFIRMED_NOTICE_WINDOW_HOURS * 60 + 1)
    expect(selectConfirmedToNotify([cand({ confirmedAt: old })], now)).toHaveLength(0)
  })
  it('no repite avisos ni toma a quien no ha confirmado', () => {
    expect(selectConfirmedToNotify([cand({ alreadyNotified: true }), cand({ confirmedAt: null })], now)).toHaveLength(0)
  })
})

describe('buildSignupNoticeEmail', () => {
  const base = { fullName: 'Abigail <Osornio>', email: 'a@b.com', company: null, phone: '55 1234', createdAt: new Date('2026-12-23T01:26:00Z') }
  it('preregistro: asunto y datos del usuario, con HTML escapado', () => {
    const m = buildSignupNoticeEmail('registered', base)
    expect(m.subject).toBe('Nuevo registro: Abigail <Osornio>')
    expect(m.html).toContain('Abigail &lt;Osornio&gt;')
    expect(m.html).not.toContain('<Osornio>')
    expect(m.html).toContain('a@b.com')
    expect(m.text).toContain('Aún no confirma su correo')
  })
  it('confirmación: asunto distinto', () => {
    const m = buildSignupNoticeEmail('confirmed', base)
    expect(m.subject).toBe('Correo confirmado: Abigail <Osornio>')
    expect(m.text).toContain('Confirmó su correo')
  })
  it('sin nombre usa el correo', () => {
    expect(buildSignupNoticeEmail('registered', { ...base, fullName: null }).subject).toBe('Nuevo registro: a@b.com')
  })
})
