'use client'
import { useEffect, useState } from 'react'
import { CheckCircle, XCircle, Sparkles, Ticket, Percent } from 'lucide-react'
import { adminFetch } from '@/lib/operations/api'
import { palette } from '@/lib/operations/theme'
import { useTheme } from '@/lib/operations/ThemeContext'
import { StatusBadge } from '@/lib/operations/StatusBadge'
import Select from '@/components/Select'

type PromoCodeRow = {
  id: string
  code: string
  type: CodeType
  trialDays: number
  maxRedemptions: number
  redemptionCount: number
  active: boolean
  expiresAt: string | null
  percentOff?: number | null
  keepTrial?: boolean
  allowedPlans?: string[]
  allowedCycles?: string[]
  firstTimeOnly?: boolean
  createdAt: string
  createdByAdminName: string
}

type CodeType = 'STANDARD' | 'FULL_ACCESS_NO_TRIAL' | 'DISCOUNT'

const PLAN_OPTIONS = [
  { key: 'monthly', label: 'Mensual' },
  { key: 'biweekly', label: 'Quincenal' },
  { key: 'weekly', label: 'Semanal' },
  { key: 'daily', label: 'Diario' },
]
const CYCLE_OPTIONS = [
  { key: 'monthly', label: 'Pago mensual' },
  { key: 'annual', label: 'Pago anual' },
]

// Resumen legible de las condiciones de un cupón de descuento.
function discountSummary(c: PromoCodeRow): string {
  const plans = c.allowedPlans?.length ? c.allowedPlans.map(k => PLAN_OPTIONS.find(p => p.key === k)?.label || k).join(', ') : 'todos los planes'
  const cycles = c.allowedCycles?.length ? c.allowedCycles.map(k => CYCLE_OPTIONS.find(p => p.key === k)?.label || k).join(', ') : 'cualquier ciclo'
  return `${plans} · ${cycles} · ${c.keepTrial === false ? 'sin prueba gratis' : 'con prueba de 7 días'}${c.firstTimeOnly === false ? '' : ' · solo clientes nuevos'}`
}

export default function OperationsPromoCodesPage() {
  const [codes, setCodes] = useState<PromoCodeRow[]>([])
  const [newCode, setNewCode] = useState('')
  const [newMaxRedemptions, setNewMaxRedemptions] = useState('1')
  const [newType, setNewType] = useState<CodeType>('STANDARD')
  const [newExpiresAt, setNewExpiresAt] = useState('')
  const [percentOff, setPercentOff] = useState('50')
  const [keepTrial, setKeepTrial] = useState(true)
  const [firstTimeOnly, setFirstTimeOnly] = useState(true)
  const [plans, setPlans] = useState<string[]>([])
  const [cycles, setCycles] = useState<string[]>(['monthly'])
  const [creating, setCreating] = useState(false)
  const { theme } = useTheme()
  const T = palette[theme]
  const selColors = { bg: T.surface, fg: T.text, border: T.border, accent: T.accent, popup: T.surface }

  const load = () => {
    adminFetch('/api/operations/promo-codes')
      .then(res => res.ok ? res.json() : { codes: [] })
      .then(data => setCodes(data.codes || []))
  }

  useEffect(() => { load() }, [])

  const handleCreate = async () => {
    setCreating(true)
    try {
      const res = await adminFetch('/api/operations/promo-codes', {
        method: 'POST',
        body: JSON.stringify({
          code: newCode.trim() || undefined,
          maxRedemptions: Number(newMaxRedemptions) || 1,
          type: newType,
          expiresAt: newExpiresAt ? new Date(`${newExpiresAt}T23:59:59`).toISOString() : undefined,
          ...(newType === 'DISCOUNT' ? { percentOff: Number(percentOff), keepTrial, firstTimeOnly, allowedPlans: plans, allowedCycles: cycles } : {}),
        }),
      })
      const data = await res.json()
      if (!res.ok) { alert(data.error || 'Error al crear el codigo'); return }
      setNewCode('')
      setNewMaxRedemptions('1')
      setNewType('STANDARD')
      setNewExpiresAt('')
      setPercentOff('50'); setKeepTrial(true); setFirstTimeOnly(true); setPlans([]); setCycles(['monthly'])
      load()
    } finally {
      setCreating(false)
    }
  }

  const toggleIn = (list: string[], set: (v: string[]) => void, key: string) =>
    set(list.includes(key) ? list.filter(k => k !== key) : [...list, key])

  const handleToggle = async (id: string) => {
    await adminFetch(`/api/operations/promo-codes/${id}/toggle`, { method: 'PATCH' })
    load()
  }

  return (
    <div style={{ padding: 24, color: T.text }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Códigos Promocionales</h1>

      <div style={{ marginBottom: 24, background: T.surface, border: `1px solid ${T.border}`, borderRadius: 8, padding: 14 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          value={newCode}
          onChange={e => setNewCode(e.target.value)}
          placeholder="Código (vacío = autogenerado)"
          style={{ padding: '6px 10px', borderRadius: 6, border: `1px solid ${T.border}`, background: 'transparent', color: T.text, fontSize: 13 }}
        />
        <input
          type="number"
          min={1}
          value={newMaxRedemptions}
          onChange={e => setNewMaxRedemptions(e.target.value)}
          placeholder="Máx. canjes"
          style={{ padding: '6px 10px', borderRadius: 6, border: `1px solid ${T.border}`, background: 'transparent', color: T.text, fontSize: 13, width: 100 }}
        />
        <Select
          tone={theme}
          colors={selColors}
          value={newType}
          onChange={e => setNewType(e.target.value as CodeType)}
        >
          <option value="STANDARD">Estándar (requiere trial)</option>
          <option value="FULL_ACCESS_NO_TRIAL">Acceso completo sin trial</option>
          <option value="DISCOUNT">Cupón de descuento (primer cobro)</option>
        </Select>
        <label style={{ fontSize: 12, color: T.textMuted, display: 'flex', alignItems: 'center', gap: 6 }}>
          Vence
          <input type="date" value={newExpiresAt} onChange={e => setNewExpiresAt(e.target.value)}
            style={{ padding: '5px 8px', borderRadius: 6, border: `1px solid ${T.border}`, background: 'transparent', color: T.text, fontSize: 13 }} />
        </label>
        <button
          onClick={handleCreate}
          disabled={creating}
          style={{ padding: '6px 14px', borderRadius: 6, border: 'none', background: T.accent, color: '#fff', fontSize: 13, fontWeight: 600, cursor: creating ? 'not-allowed' : 'pointer' }}
        >
          {creating ? 'Creando...' : 'Crear código'}
        </button>
      </div>

      {newType === 'DISCOUNT' && (
        <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${T.border}`, display: 'grid', gap: 12, fontSize: 13 }}>
          <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              Descuento
              <input type="number" min={1} max={100} value={percentOff} onChange={e => setPercentOff(e.target.value)}
                style={{ padding: '5px 8px', borderRadius: 6, border: `1px solid ${T.border}`, background: 'transparent', color: T.text, fontSize: 13, width: 64 }} />
              % del primer cobro
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              Prueba gratis
              <Select tone={theme} colors={selColors} value={keepTrial ? 'keep' : 'none'} onChange={e => setKeepTrial(e.target.value === 'keep')}>
                <option value="keep">Se conserva (descuento en el 1er cobro tras los 7 días)</option>
                <option value="none">Se omite (paga desde el día 1 con descuento)</option>
              </Select>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={firstTimeOnly} onChange={e => setFirstTimeOnly(e.target.checked)} />
              Solo clientes nuevos (una vez por persona)
            </label>
          </div>
          <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
            <div>
              <div style={{ color: T.textMuted, fontSize: 12, marginBottom: 4 }}>Planes (ninguno marcado = todos)</div>
              {PLAN_OPTIONS.map(o => (
                <label key={o.key} style={{ marginRight: 12, cursor: 'pointer' }}>
                  <input type="checkbox" checked={plans.includes(o.key)} onChange={() => toggleIn(plans, setPlans, o.key)} /> {o.label}
                </label>
              ))}
            </div>
            <div>
              <div style={{ color: T.textMuted, fontSize: 12, marginBottom: 4 }}>Ciclo de pago (ninguno marcado = todos)</div>
              {CYCLE_OPTIONS.map(o => (
                <label key={o.key} style={{ marginRight: 12, cursor: 'pointer' }}>
                  <input type="checkbox" checked={cycles.includes(o.key)} onChange={() => toggleIn(cycles, setCycles, o.key)} /> {o.label}
                </label>
              ))}
            </div>
          </div>
          <div style={{ color: T.textMuted, fontSize: 12 }}>
            El cupón se crea también en Stripe. Con pago anual el descuento se aplicaría a todo el año: por eso el ciclo mensual viene marcado por defecto.
          </div>
        </div>
      )}
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ borderBottom: `1px solid ${T.border}`, textAlign: 'left' }}>
            <th style={{ padding: '8px 10px' }}>Código</th>
            <th style={{ padding: '8px 10px' }}>Tipo</th>
            <th style={{ padding: '8px 10px' }}>Canjes</th>
            <th style={{ padding: '8px 10px' }}>Vence</th>
            <th style={{ padding: '8px 10px' }}>Estado</th>
            <th style={{ padding: '8px 10px' }}>Creado por</th>
            <th style={{ padding: '8px 10px' }}>Fecha</th>
            <th style={{ padding: '8px 10px' }}></th>
          </tr>
        </thead>
        <tbody>
          {codes.map(c => (
            <tr key={c.id} style={{ borderBottom: `1px solid ${T.border}` }}>
              <td style={{ padding: '10px' }}><code>{c.code}</code></td>
              <td style={{ padding: '10px' }}>
                <StatusBadge
                  label={c.type === 'DISCOUNT' ? `${c.percentOff ?? '?'}% primer cobro` : c.type === 'FULL_ACCESS_NO_TRIAL' ? 'Sin trial' : 'Estándar'}
                  color={c.type === 'DISCOUNT' ? '#E8A33D' : c.type === 'FULL_ACCESS_NO_TRIAL' ? '#8B7BFF' : T.textMuted}
                  icon={c.type === 'DISCOUNT' ? Percent : c.type === 'FULL_ACCESS_NO_TRIAL' ? Sparkles : Ticket}
                />
                {c.type === 'DISCOUNT' && <div style={{ fontSize: 11, color: T.textMuted, marginTop: 4, maxWidth: 280 }}>{discountSummary(c)}</div>}
              </td>
              <td style={{ padding: '10px' }}>{c.redemptionCount} / {c.maxRedemptions}</td>
              <td style={{ padding: '10px' }}>{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString('es-MX') : '—'}</td>
              <td style={{ padding: '10px' }}>
                <StatusBadge
                  label={c.active ? 'Activo' : 'Inactivo'}
                  color={c.active ? '#1D9E75' : '#888'}
                  icon={c.active ? CheckCircle : XCircle}
                />
              </td>
              <td style={{ padding: '10px' }}>{c.createdByAdminName}</td>
              <td style={{ padding: '10px' }}>{new Date(c.createdAt).toLocaleDateString('es-MX')}</td>
              <td style={{ padding: '10px' }}>
                <button
                  onClick={() => handleToggle(c.id)}
                  style={{ fontSize: 11, fontWeight: 600, background: 'none', border: `1px solid ${T.border}`, borderRadius: 6, padding: '5px 9px', color: T.text, cursor: 'pointer' }}
                >
                  {c.active ? 'Desactivar' : 'Activar'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
