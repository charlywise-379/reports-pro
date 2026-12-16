// Pruebas del helper de campaña (sin dependencias): node --test lib/campaign.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCampaign, captureFirstTouch, readCampaign, metaCampaignParams, buildBriefEvent, CAMPAIGN_TTL_MS, type CampaignStorage } from './campaign.ts'

const mem = (): CampaignStorage & { data: Record<string, string> } => {
  const data: Record<string, string> = {}
  return { data, getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v } }
}

test('parseCampaign toma solo las claves permitidas y descarta vacías o con caracteres raros', () => {
  const c = parseCampaign('?utm_source=meta&utm_medium=paid&utm_campaign=lanzamiento&utm_content=ad1&utm_term=ci&gclid=G1&fbclid=F1&x=1&utm_source2=a&email=a@b.com')
  assert.deepEqual(c, { utm_source: 'meta', utm_medium: 'paid', utm_campaign: 'lanzamiento', utm_content: 'ad1', utm_term: 'ci', gclid: 'G1', fbclid: 'F1' })
  assert.deepEqual(parseCampaign('?utm_source=&utm_medium=<script>'), {})
  assert.deepEqual(parseCampaign(''), {})
})

test('parseCampaign recorta valores largos y es insensible a mayúsculas en la clave', () => {
  const c = parseCampaign('?UTM_Source=' + 'a'.repeat(500))
  assert.equal(c.utm_source?.length, 200)
})

test('captureFirstTouch guarda la primera visita y no la pisa con visitas posteriores', () => {
  const s = mem()
  assert.equal(captureFirstTouch('?utm_source=meta&fbclid=F1', s, 1000), true)
  assert.equal(captureFirstTouch('?utm_source=google&gclid=G2', s, 2000), false)
  assert.deepEqual(readCampaign(s, 3000), { utm_source: 'meta', fbclid: 'F1' })
})

test('captureFirstTouch no guarda nada sin parámetros de campaña', () => {
  const s = mem()
  assert.equal(captureFirstTouch('?foo=bar', s, 1000), false)
  assert.deepEqual(s.data, {})
  assert.deepEqual(readCampaign(s, 1000), {})
})

test('caducidad: tras el TTL se ignora y una nueva visita con campaña puede reemplazarla', () => {
  const s = mem()
  captureFirstTouch('?utm_source=meta', s, 1000)
  assert.deepEqual(readCampaign(s, 1000 + CAMPAIGN_TTL_MS + 1), {})
  assert.equal(captureFirstTouch('?utm_source=google', s, 1000 + CAMPAIGN_TTL_MS + 1), true)
  assert.deepEqual(readCampaign(s, 1000 + CAMPAIGN_TTL_MS + 2), { utm_source: 'google' })
})

test('almacenamiento corrupto o que falla no rompe', () => {
  const s = mem(); s.data['omni_campaign_ft'] = '{no-json'
  assert.deepEqual(readCampaign(s, 1), {})
  const broken: CampaignStorage = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } }
  assert.equal(captureFirstTouch('?utm_source=a', broken, 1), false)
  assert.deepEqual(readCampaign(broken, 1), {})
})

test('metaCampaignParams solo envía utm_* a Meta (sin gclid/fbclid)', () => {
  assert.deepEqual(metaCampaignParams({ utm_source: 'meta', gclid: 'G', fbclid: 'F', utm_term: 't' }), { utm_source: 'meta', utm_term: 't' })
})

test('buildBriefEvent arma nombre, parámetros con campaña y event_id estable', () => {
  const e = buildBriefEvent('BriefStarted', { userId: 'u1', projectId: 'p1', step: 1 }, { utm_source: 'meta', utm_campaign: 'c', gclid: 'G' })
  assert.equal(e.eventName, 'BriefStarted')
  assert.equal(e.eventID, 'briefstarted_u1_p1')
  assert.deepEqual(e.metaParams, { step: 1, utm_source: 'meta', utm_campaign: 'c' })
  assert.equal(e.onceKey, 'briefstarted:u1:p1')
  const e2 = buildBriefEvent('BriefCompleted', { userId: 'u1' }, {})
  assert.equal(e2.eventID, 'briefcompleted_u1_main')
  assert.deepEqual(e2.metaParams, {})
})
