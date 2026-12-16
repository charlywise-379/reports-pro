'use client'
import React, { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import posthog from 'posthog-js'
import { gtmEvent } from '../../../lib/gtm'
import { trackMeta } from '../../../lib/metaPixel'
import { getCampaign, buildBriefEvent, type BriefEventName } from '../../../lib/campaign'
import { dashboardUrl } from '@/lib/selectedProject'
import { FaInstagram, FaFacebook, FaXTwitter, FaLinkedin, FaTiktok, FaYoutube } from 'react-icons/fa6'
import type { IconType } from 'react-icons'
import { Search, HelpCircle, Bot } from 'lucide-react'
import TutorialModal, { hasSeenTutorial } from '../../../components/TutorialModal'
import { competitiveOnboardingTutorialSteps } from '../../../lib/tutorials'
import Select from '../../../components/Select'

const STEPS = [
  { id: 1, label: 'Tu empresa' },
  { id: 2, label: 'Posicionamiento' },
  { id: 3, label: 'Competidores directos' },
  { id: 4, label: 'Competidores indirectos' },
  { id: 5, label: 'Áreas a monitorear' },
  { id: 6, label: 'Frecuencia y entrega' },
  { id: 7, label: 'Confirmación y activación' },
]

const TAGS_GROUPS: { group: string; tags: string[] }[] = [
  { group: 'Industria y Manufactura', tags: ['Automatización e Industria 4.0', 'Automotriz y Movilidad', 'Manufactura y Ensamble', 'Química y Farmacéutica'] },
  { group: 'Logística y Distribución', tags: ['Almacenamiento y Distribución', 'Gestión de Flotas', 'Logística y Transporte', 'Última Milla y Delivery'] },
  { group: 'Retail y Comercio', tags: ['Consumo Masivo (FMCG)', 'E-commerce y Marketplaces', 'Moda y Belleza', 'Retail y Comercio Físico'] },
  { group: 'Finanzas', tags: ['Banca y Servicios Financieros', 'Fintech', 'Insurtech', 'Pagos y Transferencias'] },
  { group: 'Tecnología', tags: ['Ciberseguridad', 'Desarrollo de Software y APIs', 'Infraestructura Cloud y DevOps', 'Inteligencia Artificial y Datos', 'SaaS B2B / B2C'] },
  { group: 'Salud', tags: ['Dispositivos Médicos y Biotech', 'MedTech y Salud Digital', 'Servicios de Salud y Hospitales'] },
  { group: 'Agro y Alimentos', tags: ['Agricultura y Ganadería (Agtech)', 'Alimentos y Bebidas', 'Restaurantes y FoodTech'] },
  { group: 'Bienes Raíces y Construcción', tags: ['Construcción e Infraestructura', 'Inmobiliaria y PropTech'] },
  { group: 'Educación y Turismo', tags: ['EdTech y Educación Online', 'Entretenimiento y Eventos', 'Instituciones Educativas', 'Turismo y Hotelería'] },
  { group: 'Energía y Servicios Públicos', tags: ['Energía y Renovables', 'Servicios Públicos (Utilities)'] },
  { group: 'Medios y Telecomunicaciones', tags: ['Marketing y Publicidad (AdTech)', 'Medios, Streaming y Entretenimiento', 'Telecomunicaciones'] },
  { group: 'Servicios y Sector Público', tags: ['GovTech y Sector Público', 'ONGs y Tercer Sector', 'Servicios Profesionales (Consultoría, Legal, Contabilidad, RR.HH.)'] },
]

function normalizeUrl(input: string): { normalized: string; valid: boolean } {
  const trimmed = input.trim()
  if (!trimmed) return { normalized: '', valid: false }
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(withProtocol)
    if (!parsed.hostname.includes('.')) return { normalized: withProtocol, valid: false }
    return { normalized: withProtocol, valid: true }
  } catch {
    return { normalized: withProtocol, valid: false }
  }
}
const INDUSTRY_GROUPS = [
  { group: 'Marketing & Medios', options: ['Agencia de Marketing Digital','Publicidad y Medios Tradicionales','Relaciones Públicas y Comunicación','Producción de Contenido y Video','Diseño Gráfico y Branding','SEO / SEM / Performance'] },
  { group: 'Tecnología', options: ['Software y SaaS','Desarrollo Web y Apps','Inteligencia Artificial y Machine Learning','Ciberseguridad','Cloud Computing','E-commerce y Plataformas Digitales','Fintech','Edtech','Healthtech','Proptech'] },
  { group: 'Comercio & Retail', options: ['Retail y Tiendas Físicas','E-commerce y Ventas Online','Distribución y Mayoreo','Importación y Exportación','Franquicias','Comercialización de Productos y/o Servicios'] },
  { group: 'Servicios Profesionales', options: ['Consultoría de Negocios','Consultoría Legal','Contabilidad y Finanzas','Recursos Humanos y Reclutamiento','Capacitación y Desarrollo','Arquitectura y Diseño de Interiores'] },
  { group: 'Salud & Bienestar', options: ['Clínicas y Consultorios Médicos','Farmacéutica y Biotecnología','Bienestar y Fitness','Nutrición y Salud Natural','Odontología','Salud Mental y Psicología'] },
  { group: 'Educación', options: ['Educación Básica y Media','Educación Superior','Cursos Online y E-learning','Idiomas y Certificaciones','Tutorías y Clases Particulares'] },
  { group: 'Alimentos & Bebidas', options: ['Restaurantes y Cafeterías','Bares y Entretenimiento Nocturno','Catering y Eventos','Producción de Alimentos','Bebidas y Licores','Franquicias de Comida'] },
  { group: 'Manufactura & Industria', options: ['Manufactura General','Industria Automotriz','Plásticos y Empaques','Textil y Moda','Construcción y Materiales','Maquinaria e Industria Pesada','Energía y Petróleo'] },
  { group: 'Finanzas & Seguros', options: ['Banca y Servicios Financieros','Seguros','Inversiones y Fondos','Bienes Raíces e Inmobiliaria','Crédito y Financiamiento'] },
  { group: 'Turismo & Hospitalidad', options: ['Hoteles y Hospedaje','Agencias de Viaje','Turismo y Experiencias','Aerolíneas y Transporte','Renta de Autos'] },
  { group: 'Logística & Transporte', options: ['Logística y Cadena de Suministro','Transporte de Carga','Última Milla y Delivery','Almacenamiento y Bodegas'] },
  { group: 'Entretenimiento & Cultura', options: ['Entretenimiento y Eventos','Música y Artes','Deportes y Recreación','Medios de Comunicación','Videojuegos y Gaming'] },
  { group: 'Gobierno & Social', options: ['Gobierno y Sector Público','ONG y Organizaciones Sociales','Fundaciones y Filantropía'] },
]
const DIFFS_LIB = ['Precio competitivo','Alta calidad','Servicio al cliente excepcional','Entrega rápida','Atención personalizada','Innovación constante','Tecnología avanzada','Experiencia comprobada','Especialización en el sector','Soluciones a medida','Rapidez de respuesta','Confianza y reputación','Garantía y respaldo','Cobertura nacional','Cobertura internacional','Procesos eficientes','Flexibilidad operativa','Personal altamente capacitado','Cumplimiento normativo','Seguridad y protección de datos','Sustentabilidad / enfoque ecológico','Soporte postventa','Excelente relación calidad-precio','Atención 24/7','Resultados medibles']
const SOCIAL_ICONS: Record<string, IconType> = {
  ig: FaInstagram,
  fb: FaFacebook,
  x: FaXTwitter,
  li: FaLinkedin,
  tt: FaTiktok,
  yt: FaYoutube,
}
const AREAS = [
  { id:'industries', code:'A.01', label:'Industrias a monitorear', desc:'Movimientos macro de los sectores que elegiste como foco.', meta:'12 sources', on:true },
  { id:'prices',     code:'A.02', label:'Precios de competidores', desc:'Cambios de tarifa, descuentos, paquetes y ofertas activas.', meta:'Real-time', on:true },
  { id:'campaigns',  code:'A.03', label:'Campañas de competidores', desc:'Activaciones de marketing en paid, orgánico y prensa.', meta:'Daily sweep', on:true },
  { id:'launches',   code:'A.04', label:'Lanzamientos de competidores', desc:'Productos nuevos, betas, expansiones de SKU y partnerships.', meta:'Weekly', on:true },
  { id:'hiring',     code:'A.05', label:'Hiring & talento', desc:'Contrataciones clave, equipos y señales de expansión.', meta:'Weekly', on:false },
  { id:'media',      code:'A.06', label:'Medios & prensa', desc:'Cobertura editorial, op-eds y reportajes en medios tier-1.', meta:'240 outlets', on:true },
  { id:'social',     code:'A.07', label:'Redes sociales de competidores', desc:'Engagement, sentimiento y picos virales en sus canales.', meta:'6 networks', on:true },
  { id:'geo',        code:'A.08', label:'Expansión geográfica', desc:'Aperturas, retiros y movimientos territoriales de la competencia.', meta:'Mapped', on:false },
  { id:'data',       code:'A.09', label:'Datos relevantes de industria', desc:'Indicadores, encuestas, reportes públicos y benchmarks.', meta:'Aggregated', on:false },
]
const PLANS = [
  { id:'DAILY',    label:'Diario',    tag:'PRO · DAILY',    price:149.00, priceAnnual:119.20, features:['22 reportes / mes'] },
  { id:'WEEKLY',   label:'Semanal',   tag:'PRO · WEEKLY',   price:99.00,  priceAnnual:79.20, features:['4 reportes / mes'], popular:true },
  { id:'BIWEEKLY', label:'Quincenal', tag:'PRO · BIWEEKLY', price:79.00,  priceAnnual:63.20, features:['2 reportes / mes'] },
  { id:'MONTHLY',  label:'Mensual',   tag:'PRO · MONTHLY',  price:49.00,  priceAnnual:39.20, features:['1 reporte / mes'] },
]
const DAYS  = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']
const TIMES = ['06:00','07:00','08:00','09:00','12:00','15:00','18:00','21:00']
const COUNTRIES = ['MX','CO','PE','CL','AR','BR','ES','US','UY','EC']

const emptyCompetitor = () => ({ name:'', url:'', products:'', presence:'Nacional', threat:5, ig:'', fb:'', x:'', li:'', tt:'' })
const emptyIndirect   = () => ({ id: Math.random().toString(36).slice(2), name:'', industry:'', url:'', threat:5, relevance:5 })
const emptyProduct    = () => ({ name:'', category:'', priceFrom:'', priceTo:'' })

const S: Record<string, React.CSSProperties> = {
  card:    { background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:16, padding:'22px 20px', marginBottom:16 },
  label:   { fontSize:10, fontWeight:700, letterSpacing:'0.1em', color:'#5A627A', display:'block', marginBottom:6 },
  input:   { width:'100%', background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:10, padding:'10px 14px', color:'#F0F2FF', fontSize:13, outline:'none', boxSizing:'border-box' as const, scrollbarWidth:'none' as const },
  section: { fontSize:13, fontWeight:700, color:'#F0F2FF', marginBottom:16, display:'flex', alignItems:'center', gap:10 },
  pill:    { fontSize:11, fontWeight:600, padding:'5px 12px', borderRadius:20, border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.04)', color:'#9CA3AF', cursor:'pointer' },
  pillOn:  { fontSize:11, fontWeight:600, padding:'5px 12px', borderRadius:20, border:'1px solid rgba(139,123,255,0.5)', background:'rgba(139,123,255,0.15)', color:'#8B7BFF', cursor:'pointer' },
}

function SectionNum({ n, label }: { n: string; label: string }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:18 }}>
      <div style={{ width:28, height:28, borderRadius:8, background:'rgba(139,123,255,0.15)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:800, color:'#8B7BFF', flexShrink:0 }}>{n}</div>
      <span style={{ fontSize:16, fontWeight:700, color:'#F0F2FF' }}>{label}</span>
    </div>
  )
}

function NoInfoModal({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:16 }}>
      <div style={{ background:'#171923', border:'1px solid rgba(255,255,255,0.08)', borderRadius:16, padding:28, width:420, maxWidth:'100%' }}>
        <div style={{ fontSize:16, fontWeight:800, color:'#F0F2FF', marginBottom:12 }}>No encontramos información</div>
        <p style={{ fontSize:13, color:'#9CA3AF', lineHeight:1.6, marginBottom:20 }}>{message}</p>
        <button onClick={onClose} style={{ width:'100%', padding:'10px 16px', borderRadius:10, border:'none', background:'#8B7BFF', color:'#fff', fontWeight:700, fontSize:13, cursor:'pointer' }}>
          Entendido, completar manualmente
        </button>
      </div>
    </div>
  )
}

function LoadingBar() {
  return (
    <div style={{ position:'relative', width:'100%', height:4, borderRadius:2, background:'rgba(139,123,255,0.15)', overflow:'hidden', marginTop:8 }}>
      <style>{`
        @keyframes onboarding-loading-slide {
          0% { left:-30%; }
          100% { left:100%; }
        }
      `}</style>
      <div style={{ position:'absolute', top:0, left:'-30%', width:'30%', height:'100%', borderRadius:2, background:'#8B7BFF', animation:'onboarding-loading-slide 1.2s ease-in-out infinite' }} />
    </div>
  )
}

// ──────────────────────────────────────────
// PASO 1
// ──────────────────────────────────────────
function Step1({ data, set, runAutocomplete }: any) {
  const [acLoading, setAcLoading] = useState(false)
  const [acError, setAcError] = useState('')
  const [tagSearch, setTagSearch] = useState('')
  const [showNoInfoModal, setShowNoInfoModal] = useState(false)

  const canAutocomplete = !!(data.companyName?.trim() && data.website?.trim() && normalizeUrl(data.website).valid)

  const handleAutocomplete = async () => {
    setAcError('')
    setAcLoading(true)
    try {
      const result = await runAutocomplete(data.companyName, data.website, 'company')
      const social = { ...data.socialMedia }
      let algoEncontrado = false
      if (result.instagram && !social.ig) { social.ig = result.instagram; algoEncontrado = true }
      if (result.facebook && !social.fb) { social.fb = result.facebook; algoEncontrado = true }
      if (result.twitter && !social.x) { social.x = result.twitter; algoEncontrado = true }
      if (result.linkedin && !social.li) { social.li = result.linkedin; algoEncontrado = true }
      if (result.tiktok && !social.tt) { social.tt = result.tiktok; algoEncontrado = true }
      set('socialMedia', social)
      if (result.industria && !data.industry) { set('industry', result.industria); algoEncontrado = true }
      if (result.pitch && !data.pitch) { set('pitch', result.pitch); algoEncontrado = true }
      if (result.ciudad && !data.ciudad) { set('ciudad', result.ciudad); algoEncontrado = true }
      if (result.mercadoObjetivo && !data.targetMarket) { set('targetMarket', result.mercadoObjetivo); algoEncontrado = true }
      if (!algoEncontrado) {
        setAcError(result.razonNoEncontrado || 'No encontramos información pública de esta empresa. Completa los campos manualmente.')
        setShowNoInfoModal(true)
      }
    } catch (e: any) {
      setAcError(e.message || 'No pudimos encontrar información automática')
    } finally {
      setAcLoading(false)
    }
  }

  return (
    <div>
      <div style={{ fontSize:11, fontWeight:700, letterSpacing:'0.12em', color:'#8B7BFF', marginBottom:10 }}>01 / 07 · IDENTIDAD CORPORATIVA</div>
      <h1 style={{ fontSize:38, fontWeight:900, letterSpacing:'-0.03em', color:'#F0F2FF', lineHeight:1.1, marginBottom:8 }}>
        Háblanos de <span style={{ color:'#8B7BFF' }}>tu empresa</span>
      </h1>
      <p style={{ fontSize:14, color:'#9CA3AF', marginBottom:28, lineHeight:1.6 }}>Esta información ancla todos los reportes. Cuanto más preciso seas aquí, más relevante es lo que entregamos cada semana.</p>

      {/* Identidad */}
      <div style={S.card}>
        <SectionNum n="01" label="Identidad" />
        <div style={{ display:'grid', gridTemplateColumns:'1fr', gap:14, marginBottom:14 }}>
          <div>
            <label style={S.label}>Nombre legal</label>
            <input style={S.input} value={data.companyName} onChange={e=>set('companyName',e.target.value)} placeholder="Empresa S.A. de C.V." />
          </div>
          <div>
            <label style={S.label}>Marca comercial</label>
            <input style={S.input} value={data.brand} onChange={e=>set('brand',e.target.value)} placeholder="Mi Marca" />
          </div>
          <div>
            <label style={S.label}>Sitio web</label>
            <input
              style={S.input}
              value={data.website}
              onChange={e=>set('website',e.target.value)}
              onBlur={() => {
                if (!data.website?.trim()) return
                const { normalized, valid } = normalizeUrl(data.website)
                if (valid) set('website', normalized)
              }}
              placeholder="https://tuempresa.com"
            />
            {data.website?.trim() && !normalizeUrl(data.website).valid && (
              <div style={{ fontSize:11, color:'#FF6B6B', marginTop:6 }}>Ingresa una URL válida, por ejemplo: https://tuempresa.com</div>
            )}
          </div>
          <div>
            <button
              onClick={handleAutocomplete}
              disabled={!canAutocomplete || acLoading}
              style={{
                display:'flex', alignItems:'center', gap:8, padding:'9px 16px', borderRadius:20,
                border:'1px solid rgba(139,123,255,0.3)',
                background: canAutocomplete && !acLoading ? 'rgba(139,123,255,0.15)' : 'rgba(255,255,255,0.03)',
                color: canAutocomplete && !acLoading ? '#8B7BFF' : '#5A627A',
                fontSize:12, fontWeight:600,
                cursor: canAutocomplete && !acLoading ? 'pointer' : 'not-allowed',
              }}
            >
              {acLoading ? 'Buscando...' : <><Bot size={14} />Autocompletar con IA</>}
            </button>
            {acLoading && <LoadingBar />}
            {acError && !acLoading && !showNoInfoModal && (
              <div style={{ fontSize:11, color:'#FF6B6B', marginTop:6 }}>{acError}</div>
            )}
          </div>
          {showNoInfoModal && (
            <NoInfoModal message={acError} onClose={() => { setShowNoInfoModal(false); setAcError('') }} />
          )}
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:14 }}>
          <div>
            <label style={S.label}>Industria</label>
            <Select style={{width:'100%'}} value={data.industry} onChange={e=>set('industry',e.target.value)}>
              <option value="">Seleccionar industria...</option>
              {INDUSTRY_GROUPS.map(g=>(
                <optgroup key={g.group} label={`── ${g.group} ──`}>
                  {g.options.map(o=><option key={o} value={o}>{o}</option>)}
                </optgroup>
              ))}
              <option value="Otro">Otro (especificar)</option>
            </Select>
{data.industry === 'Otro' && (
  <input style={{...S.input, marginTop:8}} value={data.industryCustom||''} onChange={e=>set('industryCustom',e.target.value)} placeholder="Describe el giro de tu negocio..." />
)}
          </div>
          <div>
            <label style={S.label}>Tamaño (Personal)</label>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:4 }}>
              {[['1-10','1-10'],['11-50','11-50'],['51-200','51-200'],['200+','200+']].map(([v,l])=>(
                <button key={v} onClick={()=>set('companySize',v)} style={{ padding:'9px 4px', borderRadius:8, border:'1px solid', fontSize:11, fontWeight:600, cursor:'pointer', textAlign:'center' as const, background: data.companySize===v ? 'rgba(139,123,255,0.2)' : 'rgba(255,255,255,0.04)', borderColor: data.companySize===v ? 'rgba(139,123,255,0.5)' : 'rgba(255,255,255,0.1)', color: data.companySize===v ? '#8B7BFF' : '#9CA3AF' }}>{l}</button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <label style={S.label}>Mercado objetivo</label>
          <input style={S.input} value={data.targetMarket} onChange={e=>set('targetMarket',e.target.value)} placeholder="Ej: B2B mid-market LATAM" />
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginTop:14 }}>
          <div>
            <label style={S.label}>Ciudad</label>
            <input style={S.input} value={data.ciudad||''} onChange={e=>set('ciudad',e.target.value)} placeholder="Ej: Monterrey, Ciudad de México..." />
          </div>
          <div>
            <label style={S.label}>País</label>
            <Select style={{width:'100%'}} value={data.pais||'México'} onChange={e=>set('pais',e.target.value)}>
              {['México','Colombia','Argentina','Chile','Perú','Ecuador','Guatemala','Costa Rica','Panamá','República Dominicana','España','Estados Unidos','Otro'].map(p=>(
                <option key={p}>{p}</option>
              ))}
            </Select>
          </div>
        </div>
      </div>
      {/* Presencia digital */}
      <div style={S.card}>
        <SectionNum n="02" label="Presencia digital" />
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, overflow:'hidden' }}>
          {[['ig','@usuario'],['fb','@pagina'],['tt','@usuario'],['yt','@canal'],['li','@empresa'],['x','@usuario']].map(([key,ph])=>{
            const Icon = SOCIAL_ICONS[key]
            return (
            <div key={key} style={{ display:'flex', alignItems:'center', gap:6, background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:10, padding:'8px 10px', minWidth:0, overflow:'hidden' }}>
              <Icon size={14} color="#8B7BFF" style={{ flexShrink:0 }} />
              <input style={{ flex:1, minWidth:0, width:0, background:'transparent', border:'none', outline:'none', color:'#F0F2FF', fontSize:12 }} value={data.socialMedia?.[key]||''} onChange={e=>set('socialMedia',{...data.socialMedia,[key]:e.target.value})} placeholder={ph} />
            </div>
            )
          })}
        </div>
      </div>

      

      {/* Catálogo */}
      <div style={S.card}>
        <SectionNum n="03" label="Catálogo y enfoque sectorial" />
        <div style={{ marginBottom:14 }}>
          <label style={S.label}>Principales productos / servicios <span style={{ color:'#5A627A', fontWeight:400 }}>separados por coma</span></label>
          <textarea style={{...S.input, minHeight:80, resize:'vertical' as const}} value={data.mainProducts} onChange={e=>set('mainProducts',e.target.value)} placeholder="Roboadvisor Norte, Fondos institucionales, Cuenta Norte Premium..." />
        </div>
        <div>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
            <label style={S.label}>Tags activos</label>
            <span style={{ fontSize:10, color:'#5A627A' }}>{(data.tags||[]).length}/10</span>
          </div>
          <div style={{ position:'relative', marginBottom:12 }}>
            <Search size={14} color="#5A627A" style={{ position:'absolute', left:14, top:'50%', transform:'translateY(-50%)', pointerEvents:'none' }} />
            <input
              style={{ ...S.input, paddingLeft:38 }}
              value={tagSearch}
              onChange={e=>setTagSearch(e.target.value)}
              placeholder="Buscar industria..."
            />
          </div>
          {(() => {
            const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
            const q = norm(tagSearch.trim())
            const allKnownTags = new Set(TAGS_GROUPS.flatMap(g => g.tags))
            const orphanTags: string[] = (data.tags||[]).filter((t: string) => !allKnownTags.has(t))
            const allTags = [...TAGS_GROUPS.flatMap(g => g.tags), ...orphanTags]
              .sort((a, b) => a.localeCompare(b, 'es'))
            const visibleTags = allTags.filter(tag =>
              (data.tags||[]).includes(tag) || norm(tag).includes(q)
            )
            return (
              <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                {visibleTags.map(tag=>{
                  const on=(data.tags||[]).includes(tag)
                  return <button key={tag} onClick={()=>set('tags', on ? data.tags.filter((t:string)=>t!==tag) : data.tags?.length<10 ? [...(data.tags||[]),tag] : data.tags)} style={on?{...S.pillOn}:{...S.pill}}>{tag}{on&&' ×'}</button>
                })}
              </div>
            )
          })()}
        </div>
      </div>
    </div>

  )
}

// ──────────────────────────────────────────
// PASO 2
// ──────────────────────────────────────────
function Step2({ data, set }: any) {
  const products: any[] = data.products || [emptyProduct()]
  const addProduct = () => products.length < 10 && set('products',[...products, emptyProduct()])
  const removeProduct = (i:number) => set('products', products.filter((_:any,idx:number)=>idx!==i))
  const updateProduct = (i:number, field:string, val:string) => set('products', products.map((p:any,idx:number)=>idx===i?{...p,[field]:val}:p))

  return (
    <div>
      <div style={{ fontSize:11, fontWeight:700, letterSpacing:'0.12em', color:'#8B7BFF', marginBottom:10 }}>02 / 07 · POSICIONAMIENTO</div>
      <h1 style={{ fontSize:38, fontWeight:900, letterSpacing:'-0.03em', color:'#F0F2FF', lineHeight:1.1, marginBottom:8 }}>
        Cómo te <span style={{ color:'#8B7BFF' }}>diferencias</span>
      </h1>
      <p style={{ fontSize:14, color:'#9CA3AF', marginBottom:28, lineHeight:1.6 }}>Tu propuesta de valor calibra cómo el motor compara mensajes, ofertas y narrativas competitivas.</p>

      {/* Diferenciadores */}
      <div style={S.card}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
          <SectionNum n="01" label="Propuesta de valor" />
        </div>
        <div style={{ marginBottom:14 }}>
          <label style={{ ...S.label, marginBottom:8 }}>Propuesta de valor <span style={{ color:'#5A627A', fontWeight:400 }}>1 frase, máx 160 char.</span></label>
          <textarea style={{...S.input, minHeight:80, resize:'vertical' as const}} maxLength={160} value={data.pitch||''} onChange={e=>set('pitch',e.target.value)} placeholder="Wealth management automatizado para mid-market latinoamericano..." />
        </div>
        <label style={{ ...S.label, marginBottom:10 }}>Diferenciadores clave · {data.industry||'Tu industria'} <span style={{ color:'#5A627A', fontWeight:400 }}>auto-curado por industria</span></label>
        <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
          {DIFFS_LIB.map(d=>{
            const on=(data.differentiators||[]).includes(d)
            return <button key={d} onClick={()=>set('differentiators', on ? data.differentiators.filter((x:string)=>x!==d) : [...(data.differentiators||[]),d])} style={on?{...S.pillOn}:{...S.pill}}>{d}{on&&' ×'}</button>
          })}
        </div>
      </div>

      {/* Productos */}
      <div style={S.card}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
          <SectionNum n="02" label="Catálogo Clave (Productos / Servicios)" />
        </div>
        {products.map((p:any, i:number)=>(
          <div key={i} style={{ background:'rgba(255,255,255,0.02)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:12, padding:'14px', marginBottom:10 }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
              <span style={{ fontSize:10, fontWeight:800, color:'#8B7BFF', fontFamily:'monospace', background:'rgba(139,123,255,0.1)', padding:'3px 8px', borderRadius:6 }}>P{String(i+1).padStart(2,'0')}</span>
              {products.length>1&&<button onClick={()=>removeProduct(i)} style={{ background:'rgba(255,107,107,0.1)', border:'1px solid rgba(255,107,107,0.2)', borderRadius:8, width:26, height:26, cursor:'pointer', color:'#FF6B6B', fontSize:13 }}>×</button>}
            </div>
            <input style={{...S.input, marginBottom:8}} value={p.name} onChange={e=>updateProduct(i,'name',e.target.value)} placeholder="Nombre del producto o servicio" />
            <input style={{...S.input, marginBottom:8}} value={p.category} onChange={e=>updateProduct(i,'category',e.target.value)} placeholder="Detalle / Categoría" />
            <div style={{ display:'grid', gridTemplateColumns:'1fr auto 1fr', gap:6, alignItems:'center' }}>
              <div style={{ position:'relative' }}>
                <span style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'#5A627A', fontSize:13 }}>$</span>
                <input style={{...S.input, paddingLeft:22}} value={p.priceFrom||''} onChange={e=>updateProduct(i,'priceFrom',e.target.value)} placeholder="Desde" />
              </div>
              <span style={{ color:'#5A627A', fontSize:12, textAlign:'center' as const }}>—</span>
              <div style={{ position:'relative' }}>
                <span style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'#5A627A', fontSize:13 }}>$</span>
                <input style={{...S.input, paddingLeft:22}} value={p.priceTo||''} onChange={e=>updateProduct(i,'priceTo',e.target.value)} placeholder="Hasta" />
              </div>
            </div>
          </div>
        ))}
        {products.length<10&&(
          <button onClick={addProduct} style={{ display:'flex', alignItems:'center', gap:8, marginTop:12, background:'rgba(139,123,255,0.08)', border:'1px dashed rgba(139,123,255,0.3)', borderRadius:10, padding:'10px 16px', color:'#8B7BFF', fontSize:13, fontWeight:600, cursor:'pointer', width:'100%' }}>
            <span style={{ fontSize:18 }}>+</span> Añadir producto · {products.length}/10
          </button>
        )}
      </div>

      {/* Presencia */}
<div style={S.card}>
  <SectionNum n="03" label="Presencia geográfica" />
  <div style={{ display:'grid', gridTemplateColumns: typeof window !== 'undefined' && window.innerWidth < 768 ? '1fr' : '1fr 1fr', gap:20, alignItems:'start' }}>
    
    {/* Controles izquierda */}
<div style={{ paddingTop:8 }}>
      <div style={{ marginBottom:16 }}>
        <label style={S.label}>Alcance</label>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          {['Local','Regional','Nacional','Internacional'].map(v=>(
            <button key={v} onClick={()=>set('presenceScope',v)} style={{ padding:'8px 16px', borderRadius:20, border:'1px solid', fontSize:12, fontWeight:600, cursor:'pointer', background: data.presenceScope===v ? '#8B7BFF' : 'rgba(255,255,255,0.04)', borderColor: data.presenceScope===v ? '#8B7BFF' : 'rgba(255,255,255,0.1)', color: data.presenceScope===v ? '#fff' : '#9CA3AF' }}>{v}</button>
          ))}
        </div>
      </div>
      <div>
        <label style={S.label}>Países activos <span style={{ color:'#5A627A', fontWeight:400 }}>· toca para activar en el mapa</span></label>
        <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
          {COUNTRIES.map(c=>{
            const on=(data.countries||[]).includes(c)
            return <button key={c} onClick={()=>set('countries', on ? (data.countries||[]).filter((x:string)=>x!==c) : [...(data.countries||[]),c])} style={{ padding:'5px 10px', borderRadius:20, border:'1px solid', fontSize:11, fontWeight:700, cursor:'pointer', transition:'all 0.2s', background: on ? 'rgba(139,123,255,0.2)' : 'rgba(255,255,255,0.04)', borderColor: on ? 'rgba(139,123,255,0.5)' : 'rgba(255,255,255,0.1)', color: on ? '#8B7BFF' : '#9CA3AF' }}>{on?`${c} ×`:c}</button>
          })}
        </div>
      </div>
    </div>

    {/* Mapa derecha */}
<div style={{ background:'rgba(255,255,255,0.02)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:14, padding:'8px 10px 6px', position:'relative', overflow:'hidden' }}>
      <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.1em', color:'#5A627A', marginBottom:2 }}>PRESENCIA · {(data.countries||[]).length} PAÍSES ACTIVOS</div>
<svg viewBox="0 0 500 260" style={{ width:'75%', height:'auto', maxHeight:150, display:'block', margin:'-6px 0 0 auto', verticalAlign:'top' }}>
        <rect width="500" height="260" fill="#0A0B14" rx="8"/>
        {/* Grid sutil */}
        {[52,104,156,208].map(y=><line key={y} x1="0" x2="500" y1={y} y2={y} stroke="rgba(255,255,255,0.03)" strokeWidth="1"/>)}
        {[100,200,300,400].map(x=><line key={x} x1={x} x2={x} y1="0" y2="260" stroke="rgba(255,255,255,0.03)" strokeWidth="1"/>)}

        {/* ── NORTEAMÉRICA ── */}
        <path d="M 52 28 L 72 22 L 95 24 L 118 20 L 138 28 L 148 38 L 152 52 L 148 68 L 138 80 L 128 90 L 118 96 L 105 98 L 92 94 L 80 86 L 68 74 L 58 60 L 48 44 Z"
          fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8"/>
        {/* Baja California */}
        <path d="M 82 98 L 78 108 L 74 122 L 76 126 L 80 120 L 84 106 L 86 98 Z"
          fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="0.6"/>

        {/* ── CENTROAMÉRICA ── */}
        <path d="M 118 96 L 128 98 L 132 104 L 128 112 L 122 116 L 116 112 L 112 104 Z"
          fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="0.6"/>

        {/* ── SUDAMÉRICA ── */}
        <path d="M 108 122 L 122 118 L 138 118 L 152 122 L 162 132 L 168 148 L 170 164 L 166 182 L 158 198 L 148 212 L 136 222 L 122 226 L 110 222 L 100 210 L 94 194 L 92 176 L 94 158 L 100 140 Z"
          fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8"/>

        {/* ── GROENLANDIA ── */}
        <path d="M 148 12 L 168 8 L 182 14 L 178 26 L 162 30 L 148 24 Z"
          fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.08)" strokeWidth="0.5"/>

        {/* ── EUROPA ── */}
        <path d="M 218 28 L 232 22 L 250 20 L 264 22 L 274 30 L 278 42 L 272 54 L 260 62 L 246 66 L 232 64 L 220 56 L 212 44 Z"
          fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8"/>
        {/* Península ibérica */}
        <path d="M 218 60 L 226 56 L 232 64 L 228 72 L 220 74 L 214 68 Z"
          fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="0.5"/>
        {/* Escandinavia */}
        <path d="M 242 14 L 250 10 L 258 14 L 260 22 L 250 20 L 242 20 Z"
          fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.08)" strokeWidth="0.5"/>

        {/* ── ÁFRICA ── */}
        <path d="M 218 78 L 238 72 L 260 70 L 278 74 L 290 86 L 296 102 L 298 120 L 296 140 L 288 158 L 274 174 L 258 184 L 242 186 L 226 180 L 214 164 L 206 144 L 204 122 L 206 100 Z"
          fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8"/>
        {/* Cuerno de África */}
        <path d="M 296 110 L 308 106 L 312 114 L 302 120 L 296 118 Z"
          fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.08)" strokeWidth="0.5"/>

        {/* ── ASIA ── */}
        <path d="M 288 18 L 320 12 L 360 10 L 400 14 L 430 20 L 448 32 L 452 48 L 444 64 L 428 76 L 408 84 L 380 88 L 350 86 L 320 80 L 298 68 L 284 52 L 282 36 Z"
          fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8"/>
        {/* Península arábiga */}
        <path d="M 290 86 L 304 82 L 314 90 L 318 106 L 308 116 L 296 112 L 288 100 Z"
          fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="0.6"/>
        {/* India */}
        <path d="M 342 88 L 358 86 L 366 96 L 364 114 L 354 126 L 340 120 L 336 104 Z"
          fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.1)" strokeWidth="0.6"/>
        {/* Japón */}
        <path d="M 438 44 L 444 40 L 450 46 L 448 56 L 440 58 L 436 50 Z"
          fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.08)" strokeWidth="0.5"/>
        {/* SEA / Indonesia simplificada */}
        <path d="M 390 106 L 410 102 L 424 108 L 426 118 L 412 122 L 396 118 Z"
          fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.08)" strokeWidth="0.5"/>

        {/* ── OCEANÍA ── */}
        <path d="M 400 148 L 426 142 L 450 146 L 462 158 L 460 174 L 446 184 L 424 186 L 406 178 L 396 164 Z"
          fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8"/>
        {/* Nueva Zelanda */}
        <path d="M 462 182 L 468 178 L 472 186 L 468 192 L 462 190 Z"
          fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.08)" strokeWidth="0.5"/>

        {/* ── PUNTOS DE PAÍSES ── */}
        {[
          { code:'MX', x:96,  y:82  },
          { code:'CO', x:124, y:136 },
          { code:'PE', x:116, y:162 },
          { code:'CL', x:118, y:202 },
          { code:'AR', x:126, y:214 },
          { code:'BR', x:148, y:172 },
          { code:'ES', x:222, y:64  },
          { code:'US', x:88,  y:58  },
          { code:'UY', x:136, y:216 },
          { code:'EC', x:110, y:148 },
        ].map(p=>{
          const on=(data.countries||[]).includes(p.code)
          return (
            <g key={p.code} onClick={()=>set('countries', (data.countries||[]).includes(p.code) ? (data.countries||[]).filter((x:string)=>x!==p.code) : [...(data.countries||[]),p.code])} style={{ cursor:'pointer' }}>
              {on && <circle cx={p.x} cy={p.y} r="12" fill="rgba(139,123,255,0.12)" stroke="rgba(139,123,255,0.25)" strokeWidth="1"/>}
              <circle cx={p.x} cy={p.y} r={on?5:3} fill={on?'#8B7BFF':'rgba(255,255,255,0.18)'} stroke={on?'rgba(180,170,255,0.8)':'rgba(255,255,255,0.08)'} strokeWidth="1.5"/>
              {on && <text x={p.x} y={p.y-9} textAnchor="middle" fill="#A89BFF" fontSize="7" fontWeight="700" fontFamily="monospace">{p.code}</text>}
              {on && (
                <circle cx={p.x} cy={p.y} r="8" fill="none" stroke="rgba(139,123,255,0.4)" strokeWidth="0.8">
                  <animate attributeName="r" from="5" to="14" dur="2s" repeatCount="indefinite"/>
                  <animate attributeName="opacity" from="0.5" to="0" dur="2s" repeatCount="indefinite"/>
                </circle>
              )}
            </g>
          )
        })}
      </svg>
      <div style={{ display:'flex', gap:10, marginTop:10, flexWrap:'wrap' }}>
        {(data.countries||[]).map((c:string)=>(
          <span key={c} style={{ fontSize:10, fontWeight:700, padding:'3px 10px', borderRadius:12, background:'rgba(139,123,255,0.15)', border:'1px solid rgba(139,123,255,0.3)', color:'#8B7BFF' }}>{c}</span>
        ))}
        {(data.countries||[]).length===0 && <span style={{ fontSize:10, color:'#3D4458' }}>Toca un país para activarlo en el mapa</span>}
      </div>
    </div>
  </div>
</div>
    </div>
  )
}

// ──────────────────────────────────────────
// PASO 3
// ──────────────────────────────────────────
// Tras eliminar la fila `removedIdx`, recalcula un índice de estado (loading/modal)
// para que siga apuntando a la misma fila lógica.
function remapIndexAfterRemoval(idx: number | null, removedIdx: number): number | null {
  if (idx === null) return null
  if (idx === removedIdx) return null
  return idx > removedIdx ? idx - 1 : idx
}

// Igual que remapIndexAfterRemoval pero para un mapa de errores por índice:
// descarta la entrada de la fila eliminada y desplaza hacia abajo las claves posteriores.
function remapErrorsAfterRemoval(errors: Record<number, string>, removedIdx: number): Record<number, string> {
  const next: Record<number, string> = {}
  for (const key of Object.keys(errors)) {
    const idx = Number(key)
    if (idx === removedIdx) continue
    next[idx > removedIdx ? idx - 1 : idx] = errors[idx]
  }
  return next
}

function Step3({ data, set, runAutocomplete }: any) {
  const list: any[] = data.directCompetitors || [emptyCompetitor()]
  const update = (i:number, field:string, val:any) => set('directCompetitors', list.map((c:any,idx:number)=>idx===i?{...c,[field]:val}:c))
  const add    = () => list.length<10 && set('directCompetitors',[...list, emptyCompetitor()])

  const [acLoadingIdx, setAcLoadingIdx] = useState<number | null>(null)
  const [acErrors, setAcErrors] = useState<Record<number, string>>({})
  const [noInfoModalIdx, setNoInfoModalIdx] = useState<number | null>(null)

  const remove = (i:number) => {
    set('directCompetitors', list.filter((_:any,idx:number)=>idx!==i))
    setAcErrors(prev => remapErrorsAfterRemoval(prev, i))
    setNoInfoModalIdx(prev => remapIndexAfterRemoval(prev, i))
    setAcLoadingIdx(prev => remapIndexAfterRemoval(prev, i))
  }

  const handleAutocomplete = async (i: number) => {
    const c = list[i]
    const requestedName = c.name
    const requestedUrl = c.url
    setAcErrors(prev => ({ ...prev, [i]: '' }))
    setAcLoadingIdx(i)
    try {
      const result = await runAutocomplete(c.name, c.url, 'competitor')
      let discarded = false
      let algoEncontrado = false
      set('directCompetitors', (prevList: any[]) => {
        const currentList = prevList || []
        const current = currentList[i]
        if (!current || current.name !== requestedName || current.url !== requestedUrl) {
          discarded = true
          return currentList
        }
        const updated: any = { ...current }
        if (result.instagram && !updated.ig) { updated.ig = result.instagram; algoEncontrado = true }
        if (result.facebook && !updated.fb) { updated.fb = result.facebook; algoEncontrado = true }
        if (result.twitter && !updated.x) { updated.x = result.twitter; algoEncontrado = true }
        if (result.linkedin && !updated.li) { updated.li = result.linkedin; algoEncontrado = true }
        if (result.tiktok && !updated.tt) { updated.tt = result.tiktok; algoEncontrado = true }
        if (result.productos && !updated.products) { updated.products = result.productos; algoEncontrado = true }
        if (typeof result.amenazaEstimada === 'number' && (!current.threat || current.threat === 5)) {
          updated.threat = result.amenazaEstimada
          algoEncontrado = true
        }
        return currentList.map((item: any, idx: number) => idx === i ? updated : item)
      })
      if (discarded) {
        console.warn('Autocomplete result discarded: competitor row', i, 'changed while request was in flight')
        setAcErrors(prev => ({ ...prev, [i]: 'La búsqueda se completó pero los datos de esta fila cambiaron mientras tanto — vuelve a intentar si lo necesitas.' }))
        return
      }
      if (!algoEncontrado) {
        setAcErrors(prev => ({ ...prev, [i]: result.razonNoEncontrado || 'No encontramos información pública de este competidor. Completa los campos manualmente.' }))
        setNoInfoModalIdx(i)
      }
    } catch (e: any) {
      setAcErrors(prev => ({ ...prev, [i]: e.message || 'No pudimos encontrar información automática' }))
    } finally {
      setAcLoadingIdx(null)
    }
  }

  return (
    <div>
      <div style={{ fontSize:11, fontWeight:700, letterSpacing:'0.12em', color:'#8B7BFF', marginBottom:10 }}>03 / 07 · MAPA DE AMENAZAS</div>
      <h1 style={{ fontSize:38, fontWeight:900, letterSpacing:'-0.03em', color:'#F0F2FF', lineHeight:1.1, marginBottom:8 }}>
        Quiénes te <span style={{ color:'#8B7BFF' }}>disputan el mercado</span>
      </h1>
      <p style={{ fontSize:14, color:'#9CA3AF', marginBottom:28, lineHeight:1.6 }}>Hasta 10 competidores directos. Asigna un nivel de amenaza — el motor pondera la cobertura de cada uno en el reporte.</p>

      <div style={S.card}>
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:13, fontWeight:800, color:'#F0F2FF', marginBottom:4 }}>Mapa de amenaza</div>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <div style={{ fontSize:11, fontWeight:700, color:'#8B7BFF', letterSpacing:'0.08em' }}>COMPETIDORES NIVEL 1 — ALTA PRIORIDAD</div>
            <button onClick={add} style={{ display:'flex', alignItems:'center', gap:6, background:'rgba(139,123,255,0.1)', border:'1px solid rgba(139,123,255,0.3)', borderRadius:20, padding:'6px 14px', color:'#8B7BFF', fontSize:12, fontWeight:600, cursor:'pointer', flexShrink:0, marginLeft:12 }}>+ Competidor</button>
          </div>
        </div>

        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          {list.map((c:any, i:number)=>(
            <div key={i} style={{ background:'rgba(255,255,255,0.02)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:14, padding:'16px' }}>
              <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:14 }}>
                <div style={{ width:40, height:40, borderRadius:10, background:'rgba(139,123,255,0.2)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, fontWeight:800, color:'#8B7BFF', flexShrink:0 }}>{c.name?c.name[0].toUpperCase():'?'}</div>
                <div style={{ flex:1, display:'flex', flexDirection:'column', gap:8 }}>
                  <input style={S.input} value={c.name} onChange={e=>update(i,'name',e.target.value)} placeholder="Nombre del competidor" />
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                    <input
                      style={S.input}
                      value={c.url}
                      onChange={e=>update(i,'url',e.target.value)}
                      onBlur={() => {
                        if (!c.url?.trim()) return
                        const { normalized, valid } = normalizeUrl(c.url)
                        if (valid) update(i, 'url', normalized)
                      }}
                      placeholder="sitio.com"
                    />
                    <input style={S.input} value={c.products} onChange={e=>update(i,'products',e.target.value)} placeholder="Productos en competencia" />
                  </div>
                </div>
                <button
                  onClick={()=>handleAutocomplete(i)}
                  disabled={!(c.name?.trim() && c.url?.trim() && normalizeUrl(c.url).valid) || acLoadingIdx === i}
                  style={{
                    display:'flex', alignItems:'center', justifyContent:'center', gap:4, flexShrink:0,
                    padding:'8px 12px', borderRadius:8,
                    border:'1px solid rgba(139,123,255,0.3)',
                    background: (c.name?.trim() && c.url?.trim() && normalizeUrl(c.url).valid && acLoadingIdx !== i) ? 'rgba(139,123,255,0.15)' : 'rgba(255,255,255,0.03)',
                    color: (c.name?.trim() && c.url?.trim() && normalizeUrl(c.url).valid && acLoadingIdx !== i) ? '#8B7BFF' : '#5A627A',
                    fontSize:11, fontWeight:600,
                    cursor: (c.name?.trim() && c.url?.trim() && normalizeUrl(c.url).valid && acLoadingIdx !== i) ? 'pointer' : 'not-allowed',
                  }}
                >
                  {acLoadingIdx === i ? 'Buscando...' : <><Bot size={12} />IA</>}
                </button>
                {list.length>1&&<button onClick={()=>remove(i)} style={{ background:'rgba(255,107,107,0.1)', border:'1px solid rgba(255,107,107,0.2)', borderRadius:8, width:28, height:28, cursor:'pointer', color:'#FF6B6B', fontSize:14 }}>×</button>}
              </div>
              {acLoadingIdx === i && <LoadingBar />}
              {c.url?.trim() && !normalizeUrl(c.url).valid && <div style={{ fontSize:11, color:'#FF6B6B', marginBottom:10 }}>Ingresa una URL válida, por ejemplo: sitio.com</div>}
              {acErrors[i] && acLoadingIdx !== i && noInfoModalIdx !== i && <div style={{ fontSize:11, color:'#FF6B6B', marginBottom:10 }}>{acErrors[i]}</div>}
              {noInfoModalIdx === i && (
                <NoInfoModal message={acErrors[i]} onClose={() => { setNoInfoModalIdx(null); setAcErrors(prev => ({ ...prev, [i]: '' })) }} />
              )}

<div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:14 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                  <span style={{ fontSize:11, fontWeight:700, color:'#5A627A', flexShrink:0 }}>PRESENCIA</span>
                  {['Local','Regional','Nacional','Internacional'].map(v=>(
                    <button key={v} onClick={()=>update(i,'presence',v)} style={{ padding:'5px 10px', borderRadius:16, border:'1px solid', fontSize:11, fontWeight:600, cursor:'pointer', background: c.presence===v ? 'rgba(139,123,255,0.2)' : 'transparent', borderColor: c.presence===v ? 'rgba(139,123,255,0.5)' : 'rgba(255,255,255,0.1)', color: c.presence===v ? '#8B7BFF' : '#5A627A' }}>{v}</button>
                  ))}
                </div>
                <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                  {['ig','fb','x','li','tt'].map((key)=>{
                    const Icon = SOCIAL_ICONS[key]
                    return (
                    <div key={key} style={{ display:'flex', alignItems:'center', gap:6, background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', borderRadius:10, padding:'6px 10px', flex:1, minWidth:100 }}>
                      <Icon size={14} color="#8B7BFF" style={{ flexShrink:0 }} />
                      <input style={{ width:'100%', background:'transparent', border:'none', outline:'none', color:'#F0F2FF', fontSize:12 }} value={c[key]||''} onChange={e=>update(i,key,e.target.value)} placeholder="@usuario" />
                    </div>
                    )
                  })}
                </div>
              </div>

              <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                <span style={{ fontSize:10, fontWeight:700, color:'#5A627A', width:60 }}>AMENAZA</span>
                <input type="range" min={1} max={10} value={c.threat} onChange={e=>update(i,'threat',+e.target.value)} style={{ flex:1, accentColor:'#8B7BFF' }} />
                <span style={{ fontSize:14, fontWeight:800, color: c.threat>=8?'#FF6B6B':c.threat>=5?'#F2C063':'#6EE7A4', minWidth:40 }}>{c.threat}/10</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────
// PASO 4
// ──────────────────────────────────────────
function Step4({ data, set }: any) {
  const list: any[] = data.indirectCompetitors || [emptyIndirect()]
  const update = (i:number, field:string, val:any) => set('indirectCompetitors', list.map((c:any,idx:number)=>idx===i?{...c,[field]:val}:c))
  const add    = () => list.length<10 && set('indirectCompetitors',[...list, emptyIndirect()])
  const remove = (i:number) => set('indirectCompetitors', list.filter((_:any,idx:number)=>idx!==i))

  const quad = (t:number,r:number) => t>=6&&r>=6?'🔴 Disruptor real':t>=6&&r<6?'🟡 Vigilar':t<6&&r>=6?'🟣 Friccional':'⚪ Ruido bajo'

  return (
    <div>
      <div style={{ fontSize:11, fontWeight:700, letterSpacing:'0.12em', color:'#8B7BFF', marginBottom:10 }}>04 / 07 · DISRUPTORES ADYACENTES</div>
      <h1 style={{ fontSize:24, fontWeight:900, letterSpacing:'-0.02em', color:'#F0F2FF', lineHeight:1.2, marginBottom:8 }}>
        Competidores Nivel 2, <span style={{ color:'#8B7BFF' }}>menos participación, los tenemos a la vista</span>
      </h1>
      <p style={{ fontSize:14, color:'#9CA3AF', marginBottom:28, lineHeight:1.6 }}>Sustitutos, adyacentes y disruptores potenciales. El sistema los pondera con menor frecuencia pero alta sensibilidad a movimientos atípicos.</p>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:12, marginBottom:16 }}>
        {[
          { label:'AMENAZA PROM.', value: list.length ? (list.reduce((a:number,c:any)=>a+c.threat,0)/list.length).toFixed(1)+'/10' : '—' },
          { label:'RELEVANCIA PROM.', value: list.length ? (list.reduce((a:number,c:any)=>a+c.relevance,0)/list.length).toFixed(1)+'/10' : '—' },
          { label:'SLOTS', value: `${list.length}/10` },
        ].map((m,i)=>(
          <div key={i} style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'14px 16px' }}>
            <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.1em', color:'#5A627A', marginBottom:6 }}>{m.label}</div>
            <div style={{ fontSize:20, fontWeight:800, color:'#F0F2FF' }}>{m.value}</div>
          </div>
        ))}
      </div>

      <div style={S.card}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16, flexWrap:'wrap', gap:8 }}>
          <SectionNum n="02" label="Competidores Nivel 2" />
          <button onClick={add} style={{ display:'flex', alignItems:'center', gap:6, background:'rgba(139,123,255,0.1)', border:'1px solid rgba(139,123,255,0.3)', borderRadius:20, padding:'6px 14px', color:'#8B7BFF', fontSize:12, fontWeight:600, cursor:'pointer' }}>+ Competidor</button>
        </div>

        {list.map((c:any,i:number)=>(
          <div key={c.id||i} style={{ background:'rgba(255,255,255,0.02)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:14, padding:'16px', marginBottom:12 }}>
            <div style={{ display:'grid', gridTemplateColumns:'auto 1fr 1fr auto', gap:10, alignItems:'center', marginBottom:14 }}>
              <div style={{ width:36, height:36, borderRadius:10, background:'rgba(93,212,212,0.15)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, fontWeight:800, color:'#5DD4D4' }}>{c.name?c.name[0].toUpperCase():'?'}</div>
              <input style={S.input} value={c.name} onChange={e=>update(i,'name',e.target.value)} placeholder="Nombre del competidor" />
              <input style={S.input} value={c.industry} onChange={e=>update(i,'industry',e.target.value)} placeholder="Industria / Categoría" />
              {list.length>1&&<button onClick={()=>remove(i)} style={{ background:'rgba(255,107,107,0.1)', border:'1px solid rgba(255,107,107,0.2)', borderRadius:8, width:28, height:28, cursor:'pointer', color:'#FF6B6B', fontSize:14 }}>×</button>}
            </div>
            <input style={{...S.input, marginBottom:14}} value={c.url||''} onChange={e=>update(i,'url',e.target.value)} placeholder="sitio.com (opcional)" />
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
              <div>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
                  <span style={{ fontSize:10, fontWeight:700, color:'#5A627A' }}>AMENAZA</span>
                  <span style={{ fontSize:12, fontWeight:800, color:'#F2C063' }}>{c.threat}/10</span>
                </div>
                <input type="range" min={0} max={10} value={c.threat} onChange={e=>update(i,'threat',+e.target.value)} style={{ width:'100%', accentColor:'#F2C063' }} />
              </div>
              <div>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
                  <span style={{ fontSize:10, fontWeight:700, color:'#5A627A' }}>RELEVANCIA</span>
                  <span style={{ fontSize:12, fontWeight:800, color:'#5DD4D4' }}>{c.relevance}/10</span>
                </div>
                <input type="range" min={0} max={10} value={c.relevance} onChange={e=>update(i,'relevance',+e.target.value)} style={{ width:'100%', accentColor:'#5DD4D4' }} />
              </div>
            </div>
            <div style={{ marginTop:12, display:'flex', alignItems:'center', gap:12, background:'rgba(255,255,255,0.02)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:12, padding:'10px 14px' }}>
              {/* Ícono semáforo */}
              <div style={{ display:'flex', flexDirection:'column', gap:3, flexShrink:0 }}>
                <div style={{ width:10, height:10, borderRadius:'50%', background: c.threat>=8&&c.relevance>=8 ? '#FF6B6B' : 'rgba(255,107,107,0.15)', border:'1px solid rgba(255,107,107,0.3)', transition:'all 0.3s' }}/>
                <div style={{ width:10, height:10, borderRadius:'50%', background: c.threat>=5&&c.relevance>=5&&!(c.threat>=8&&c.relevance>=8) ? '#F2C063' : 'rgba(242,192,99,0.15)', border:'1px solid rgba(242,192,99,0.3)', transition:'all 0.3s' }}/>
                <div style={{ width:10, height:10, borderRadius:'50%', background: c.threat<5&&c.relevance<5 ? '#6EE7A4' : 'rgba(110,231,164,0.15)', border:'1px solid rgba(110,231,164,0.3)', transition:'all 0.3s' }}/>
              </div>
              {/* Texto */}
              <div>
                <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.1em', color:'#5A627A', marginBottom:3 }}>ALERTA COMPETIDORES INDIRECTOS</div>
                <div style={{ fontSize:12, fontWeight:700, color:
                  c.threat>=8&&c.relevance>=8 ? '#FF6B6B' :
                  c.threat>=6&&c.relevance>=6 ? '#F2C063' :
                  c.threat>=6&&c.relevance<6  ? '#8B7BFF' :
                  '#6EE7A4'
                }}>
                  {c.threat>=8&&c.relevance>=8 ? '🔴 Disruptor real — monitoreo diario' :
                   c.threat>=6&&c.relevance>=6 ? '🟡 Vigilar de cerca — riesgo moderado' :
                   c.threat>=6&&c.relevance<6  ? '🟣 Friccional — impacto parcial' :
                                                 '🟢 Ruido bajo — sin acción inmediata'}
                </div>
              </div>
              {/* Barra de riesgo */}
              <div style={{ marginLeft:'auto', textAlign:'right', flexShrink:0 }}>
                <div style={{ fontSize:9, color:'#5A627A', marginBottom:4 }}>RIESGO COMBINADO</div>
                <div style={{ width:60, height:6, background:'rgba(255,255,255,0.06)', borderRadius:3, overflow:'hidden' }}>
                  <div style={{ height:'100%', width:`${((c.threat+c.relevance)/20)*100}%`, background:
                    c.threat>=8&&c.relevance>=8 ? '#FF6B6B' :
                    c.threat>=6&&c.relevance>=6 ? '#F2C063' :
                    '#6EE7A4', borderRadius:3, transition:'width 0.3s'
                  }}/>
                </div>
                <div style={{ fontSize:11, fontWeight:800, color:'#F0F2FF', marginTop:3 }}>{Math.round((c.threat+c.relevance)/2)}/10</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ──────────────────────────────────────────
// PASO 5
// ──────────────────────────────────────────
function Step5({ data, set }: any) {
  const active: string[] = data.monitorAreas || AREAS.filter(a=>a.on).map(a=>a.id)
  const depth: Record<string,number> = data.areaDepth || {}
  const toggle = (id:string) => set('monitorAreas', active.includes(id)?active.filter(x=>x!==id):[...active,id])
  const setDepth = (id:string, v:number) => set('areaDepth',{...depth,[id]:v})

  return (
    <div>
      <div style={{ fontSize:11, fontWeight:700, letterSpacing:'0.12em', color:'#8B7BFF', marginBottom:10 }}>05 / 07 · ALCANCE DE MONITOREO</div>
      <h1 style={{ fontSize:38, fontWeight:900, letterSpacing:'-0.03em', color:'#F0F2FF', lineHeight:1.1, marginBottom:8 }}>
        Qué debe <span style={{ color:'#8B7BFF' }}>vigilar el motor</span>
      </h1>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:28 }}>
        <p style={{ fontSize:14, color:'#9CA3AF', lineHeight:1.6, maxWidth:480 }}>Selecciona las áreas que quieres en cada reporte. Cada una activa pipelines independientes de scraping, NLP y verificación.</p>
        <div/>
      </div>

      <div style={S.card}>
        <SectionNum n="01" label="Activar áreas" />
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          {AREAS.map(a=>{
            const on=active.includes(a.id)
            return (
              <button key={a.id} onClick={()=>toggle(a.id)} style={{ textAlign:'left', padding:'18px', borderRadius:14, border:'1px solid', cursor:'pointer', transition:'all 0.2s', background: on ? 'rgba(139,123,255,0.1)' : 'rgba(255,255,255,0.02)', borderColor: on ? 'rgba(139,123,255,0.4)' : 'rgba(255,255,255,0.06)', position:'relative' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                  <span style={{ fontSize:9, fontWeight:700, letterSpacing:'0.1em', color:'#5A627A', fontFamily:'monospace' }}>{a.code}</span>
                  <div style={{ width:22, height:22, borderRadius:6, background: on ? '#8B7BFF' : 'rgba(255,255,255,0.06)', border:'1px solid', borderColor: on ? '#8B7BFF' : 'rgba(255,255,255,0.1)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    {on&&<span style={{ color:'#fff', fontSize:12, fontWeight:800 }}>✓</span>}
                  </div>
                </div>
                <div style={{ fontSize:14, fontWeight:700, color: on ? '#F0F2FF' : '#9CA3AF', marginBottom:6 }}>{a.label}</div>
                <div style={{ fontSize:12, color:'#5A627A', lineHeight:1.5, marginBottom:12 }}>{a.desc}</div>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <span style={{ fontSize:10, fontFamily:'monospace', color: on ? '#8B7BFF' : '#3D4458' }}>{a.meta}</span>
                  <span style={{ fontSize:10, fontWeight:700, color: on ? '#6EE7A4' : '#3D4458' }}>{on?'ON':'OFF'}</span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Profundidad */}
      {active.length > 0 && (
        <div style={S.card}>
          <SectionNum n="02" label="Profundidad por área" />
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
            {active.slice(0,6).map(id=>{
              const area = AREAS.find(a=>a.id===id)!
              const val = depth[id] || 7
              return (
                <div key={id}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                    <span style={{ fontSize:10, fontWeight:700, letterSpacing:'0.08em', color:'#5A627A' }}>{area.label.toUpperCase()} · PROFUNDIDAD</span>
                    <div style={{ width:24, height:24, borderRadius:12, background:'#8B7BFF', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:800, color:'#fff' }}>{val}</div>
                  </div>
                  <input type="range" min={1} max={10} value={val} onChange={e=>setDepth(id,+e.target.value)} style={{ width:'100%', accentColor:'#8B7BFF' }} />
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ──────────────────────────────────────────
// PASO 6
// ──────────────────────────────────────────
function Step6({ data, set, isMobile }: any) {
  const annual = data.annualBilling || false
  const planId = data.frequency || 'WEEKLY'
  const plan = PLANS.find(p=>p.id===planId)!

  return (
    <div>
      <div style={{ fontSize:11, fontWeight:700, letterSpacing:'0.12em', color:'#8B7BFF', marginBottom:10 }}>06 / 07 · CADENCIA & CANALES</div>
      <h1 style={{ fontSize:38, fontWeight:900, letterSpacing:'-0.03em', color:'#F0F2FF', lineHeight:1.1, marginBottom:8 }}>
        Cuándo y <span style={{ color:'#8B7BFF' }}>cómo lo recibes</span>
      </h1>
      <p style={{ fontSize:14, color:'#9CA3AF', marginBottom:28, lineHeight:1.6 }}>Elige plan, frecuencia, día, hora y canales. Puedes cambiarlo después sin perder histórico.</p>

      {/* Planes */}
      <div style={S.card}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
          <SectionNum n="01" label="Plan de inteligencia" />
          <div style={{ display:'flex', gap:6, background:'rgba(255,255,255,0.05)', borderRadius:20, padding:4 }}>
            <button onClick={()=>set('annualBilling',false)} style={{ padding:'5px 14px', borderRadius:16, border:'none', fontSize:11, fontWeight:700, cursor:'pointer', background:!annual?'#8B7BFF':'transparent', color:!annual?'#fff':'#9CA3AF' }}>Mensual</button>
            <button onClick={()=>set('annualBilling',true)} style={{ padding:'5px 14px', borderRadius:16, border:'none', fontSize:11, fontWeight:700, cursor:'pointer', background:annual?'#8B7BFF':'transparent', color:annual?'#fff':'#9CA3AF', display:'flex', alignItems:'center', gap:6 }}>Anual <span style={{ background:'#6EE7A4', color:'#0D0F1A', padding:'1px 6px', borderRadius:8, fontSize:9, fontWeight:800 }}>-20%</span></button>
          </div>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          {PLANS.map(p=>{
            const on=planId===p.id
            const price=annual?p.priceAnnual:p.price
            return (
              <button key={p.id} onClick={()=>set('frequency',p.id)}
                style={{ textAlign:'left' as const, padding:'18px 16px', borderRadius:16, border:'2px solid', cursor:'pointer', transition:'all 0.2s', background: on ? 'rgba(139,123,255,0.12)' : 'rgba(255,255,255,0.02)', borderColor: on ? '#8B7BFF' : 'rgba(255,255,255,0.08)', position:'relative', display:'flex', flexDirection:'column' as const, minHeight:200 }}>
                {p.popular && (
                  <div style={{ position:'absolute', top:-11, left:'50%', transform:'translateX(-50%)', background:'linear-gradient(135deg,#8B7BFF,#5DD4D4)', color:'#0D0F1A', fontSize:9, fontWeight:800, padding:'3px 12px', borderRadius:20, letterSpacing:'0.08em', whiteSpace:'nowrap' as const }}>★ RECOMENDADO</div>
                )}
                {on && (
                  <div style={{ position:'absolute', top:10, right:10, width:18, height:18, borderRadius:'50%', background:'#8B7BFF', display:'flex', alignItems:'center', justifyContent:'center', fontSize:10, color:'#fff', fontWeight:900 }}>✓</div>
                )}
                <div style={{ fontSize:8, fontWeight:700, letterSpacing:'0.12em', color: on ? '#8B7BFF' : '#3D4458', marginBottom:6, fontFamily:'monospace' }}>{p.tag}</div>
                <div style={{ fontSize:18, fontWeight:900, color: on ? '#F0F2FF' : '#9CA3AF', marginBottom:8, lineHeight:1 }}>{p.label}</div>
                <div style={{ marginBottom:12 }}>
                  <span style={{ fontSize:24, fontWeight:900, color: on ? '#8B7BFF' : '#5A627A' }}>USD {price.toFixed(2)}</span>
                  <span style={{ fontSize:11, color:'#5A627A', marginLeft:4 }}>/mes</span>
                  {annual && <div style={{ fontSize:9, color:'#6EE7A4', fontWeight:700, marginTop:2 }}>20% OFF precio anual</div>}
                </div>
                <div style={{ flex:1, display:'flex', flexDirection:'column' as const, gap:5 }}>
                  {p.features.map((f,i)=>(
                    <div key={i} style={{ display:'flex', alignItems:'flex-start', gap:5, fontSize:10, color: on ? '#C4C9E2' : '#5A627A', lineHeight:1.4 }}>
                      <span style={{ color: on ? '#8B7BFF' : '#3D4458', flexShrink:0, marginTop:1 }}>✓</span>
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Día + Hora */}
      <div style={{ display:'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap:16, marginBottom:16 }}>
        <div style={S.card}>
          <SectionNum n="02" label="Día de entrega" />
          {data.frequency === 'DAILY' ? (
            <>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:4 }}>
                {DAYS.map((d,i)=>(
                  <button key={i} disabled style={{ padding:'8px 4px', borderRadius:10, border:'1px solid', fontSize:11, fontWeight:700, cursor:'not-allowed', textAlign:'center' as const, background:'#8B7BFF', borderColor:'#8B7BFF', color:'#fff', opacity:0.7 }}>{d}</button>
                ))}
              </div>
              <p style={{ fontSize:11, color:'#8B7BFF', marginTop:10 }}>📅 Plan Diario — tu reporte llega todos los días hábiles</p>
            </>
          ) : (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:4 }}>
              {DAYS.map((d,i)=>(
                <button key={i} onClick={()=>set('deliveryDay',i)} style={{ padding:'8px 4px', borderRadius:10, border:'1px solid', fontSize:11, fontWeight:700, cursor:'pointer', textAlign:'center' as const, background: data.deliveryDay===i ? '#8B7BFF' : 'rgba(255,255,255,0.04)', borderColor: data.deliveryDay===i ? '#8B7BFF' : 'rgba(255,255,255,0.08)', color: data.deliveryDay===i ? '#fff' : '#5A627A' }}>{d}</button>
              ))}
            </div>
          )}
        </div>
        <div style={S.card}>
          <SectionNum n="03" label="Horario" />
          <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
            {TIMES.map((t,i)=>(
              <button key={i} onClick={()=>set('deliveryTime',i)} style={{ padding:'8px 12px', borderRadius:10, border:'1px solid', fontSize:12, fontWeight:700, fontFamily:'monospace', cursor:'pointer', background: data.deliveryTime===i ? '#8B7BFF' : 'rgba(255,255,255,0.04)', borderColor: data.deliveryTime===i ? '#8B7BFF' : 'rgba(255,255,255,0.08)', color: data.deliveryTime===i ? '#fff' : '#5A627A' }}>{t}</button>
            ))}
          </div>
          <p style={{ fontSize:11, color:'#3D4458', marginTop:10 }}>🏆 Lunes 07:00 maximiza adopción ejecutiva</p>
        </div>
      </div>

      {/* Canales */}
      <div style={S.card}>
        <SectionNum n="04" label="Canales de entrega" />
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:12, marginBottom:16 }}>
          {[['EMAIL','Email','PDF + HTML'],['WHATSAPP','WhatsApp','Resumen + link'],['BOTH','Ambos','Recomendado']].map(([v,l,sub])=>(
            <button key={v} onClick={()=>set('deliveryChannel',v)} style={{ padding:'16px', borderRadius:12, border:'1px solid', cursor:'pointer', background: data.deliveryChannel===v ? 'rgba(139,123,255,0.15)' : 'rgba(255,255,255,0.03)', borderColor: data.deliveryChannel===v ? 'rgba(139,123,255,0.5)' : 'rgba(255,255,255,0.08)', textAlign:'center' as const }}>
              <div style={{ fontSize:13, fontWeight:700, color: data.deliveryChannel===v ? '#F0F2FF' : '#9CA3AF', marginBottom:4 }}>{l}</div>
              <div style={{ fontSize:11, color:'#5A627A' }}>{sub}</div>
            </button>
          ))}
        </div>
        {(data.deliveryChannel==='EMAIL'||data.deliveryChannel==='BOTH') && (
          <div style={{ marginBottom:12 }}>
            <label style={S.label}>Email de entrega</label>
            <input style={S.input} type="email" value={data.deliveryEmail||''} onChange={e=>set('deliveryEmail',e.target.value)} placeholder="director@tuempresa.com" />
          </div>
        )}
        {(data.deliveryChannel==='WHATSAPP'||data.deliveryChannel==='BOTH') && (
          <div>
            <label style={S.label}>WhatsApp</label>
            <input style={S.input} type="tel" value={data.deliveryPhone||''} onChange={e=>set('deliveryPhone',e.target.value)} placeholder="+52 81 1234 5678" />
          </div>
        )}
      </div>
    </div>
  )
}

// ──────────────────────────────────────────
// PASO 7
// ──────────────────────────────────────────
function Step7({ data, loading, onActivate, onSave, errorMsg, isEditing, isMobile }: any) {
  const plan = PLANS.find(p=>p.id===(data.frequency||'WEEKLY'))!
  const price = data.annualBilling ? plan.priceAnnual : plan.price
  const directCount = (data.directCompetitors||[]).filter((c:any)=>c.name).length
  const indirectCount = (data.indirectCompetitors||[]).filter((c:any)=>c.name).length
  const activeAreas = (data.monitorAreas||[]).length

  return (
    <div>
      <div style={{ fontSize:11, fontWeight:700, letterSpacing:'0.12em', color:'#8B7BFF', marginBottom:10 }}>07 / 07 · BRIEFING CONSOLIDADO</div>
      <h1 style={{ fontSize:38, fontWeight:900, letterSpacing:'-0.03em', color:'#F0F2FF', lineHeight:1.1, marginBottom:8 }}>
        Listo para <span style={{ color:'#8B7BFF' }}>activar</span>
      </h1>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:28 }}>
        <p style={{ fontSize:14, color:'#9CA3AF', lineHeight:1.6, maxWidth:400 }}>Revisa la configuración y dispara la primera ronda de inteligencia. El motor entregará el reporte inicial en aproximadamente 6 horas.</p>
        <div style={{ textAlign:'right', flexShrink:0 }}>
          <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.1em', color:'#5A627A' }}>SCORE</div>
          <div style={{ fontSize:24, fontWeight:900, color:'#6EE7A4' }}>94/100</div>
          <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.1em', color:'#6EE7A4' }}>STATUS READY</div>
        </div>
      </div>

      {/* Resumen ejecutivo */}
      <div style={S.card}>
        <SectionNum n="01" label="Resumen ejecutivo" />
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          {[
            { label:'EMPRESA', title: data.companyName||data.brand||'—', items:[`${data.industry||'—'} · ${data.companySize||'—'} empleados`, data.presenceScope||'—', data.website||'—'] },
            { label:'POSICIONAMIENTO', title: data.pitch ? data.pitch.slice(0,40)+'...' : '—', items:[`${(data.products||[]).filter((p:any)=>p.name).length} productos cargados`, `${(data.differentiators||[]).length} diferenciadores clave`, data.presenceScope ? `Presencia ${data.presenceScope.toLowerCase()}` : '—'] },
            { label:'COMPETIDORES DIRECTOS', title: `${directCount} marcas · amenaza media ${directCount ? ((data.directCompetitors||[]).filter((c:any)=>c.name).reduce((a:number,c:any)=>a+c.threat,0)/Math.max(directCount,1)).toFixed(1) : '0'}`, items: (data.directCompetitors||[]).filter((c:any)=>c.name).slice(0,3).map((c:any)=>`${c.name} · ${c.threat}/10`) },
            { label:'COMPETIDORES INDIRECTOS', title: `${indirectCount} sustitutos · sensibilidad alta`, items: (data.indirectCompetitors||[]).filter((c:any)=>c.name).slice(0,3).map((c:any)=>c.name) },
            { label:'ÁREAS DE MONITOREO', title: `${activeAreas} áreas · ${activeAreas*4} pipelines`, items: (data.monitorAreas||[]).slice(0,3).map((id:string)=>AREAS.find(a=>a.id===id)?.label||id) },
            { label:'ENTREGA', title: `${DAYS[data.deliveryDay||0]} ${TIMES[data.deliveryTime||0]} · ${plan.label.toLowerCase()}`, items:[`${data.deliveryChannel==='BOTH'?'Email + WhatsApp':data.deliveryChannel==='EMAIL'?'Email':'WhatsApp'}`, `Plan ${plan.tag}`, `USD ${price.toFixed(2)} / mes`] },
          ].map((card,i)=>(
            <div key={i} style={{ background:'rgba(255,255,255,0.02)', border:'1px solid rgba(255,255,255,0.06)', borderRadius:14, padding:'18px' }}>
              <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.12em', color:'#5A627A', marginBottom:10 }}>{card.label}</div>
              <div style={{ fontSize:16, fontWeight:800, color:'#F0F2FF', marginBottom:10, lineHeight:1.3 }}>{card.title}</div>
              {card.items.map((item:string,j:number)=>(
                <div key={j} style={{ display:'flex', alignItems:'center', gap:6, fontSize:12, color:'#9CA3AF', marginBottom:4 }}>
                  <span style={{ width:4, height:4, borderRadius:'50%', background:'#8B7BFF', flexShrink:0 }} />
                  {item}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div style={S.card}>
        <SectionNum n="02" label="Vista previa del reporte" />
        <div style={{ display:'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap:16 }}>

          {/* Portada */}
          <div style={{ background:'#080A12', border:'1px solid rgba(139,123,255,0.2)', borderRadius:12, overflow:'hidden' }}>
            <div style={{ padding:'20px 20px 16px' }}>
              <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.12em', color:'#5A627A', fontFamily:'monospace', marginBottom:12 }}>
                {plan.label.toUpperCase()} · EDICIÓN 001
              </div>
              <div style={{ fontSize:24, fontWeight:900, color:'#F0F2FF', lineHeight:1.15, marginBottom:4 }}>
                Inteligencia<br/>
                <span style={{ color:'#8B7BFF', fontStyle:'italic' }}>Sectorial</span><br/>
                <span style={{ fontSize:18 }}>{data.companyName||data.brand||'Tu empresa'}</span>
              </div>
              <div style={{ fontSize:11, color:'#5A627A', marginTop:10, lineHeight:1.6 }}>
                Vista previa de la portada. Incluirá movimientos clave, radar competitivo, lectura editorial y feed de señales.
              </div>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:1, background:'rgba(255,255,255,0.05)', borderTop:'1px solid rgba(255,255,255,0.05)' }}>
              {[
                { label:'MOVIMIENTOS', value:'12', color:'#8B7BFF' },
                { label:'LANZAMIENTOS', value:'3', color:'#5DD4D4' },
                { label:'CAMBIOS DE PRECIO', value:'8', color:'#F2C063' },
                { label:'IMPACTO EN MEDIOS', value:'47', color:'#6EE7A4' },
              ].map((m,i)=>(
                <div key={i} style={{ background:'#080A12', padding:'14px 16px', borderTop: i>=2 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}>
                  <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.1em', color:'#5A627A', fontFamily:'monospace', marginBottom:6 }}>{m.label}</div>
                  <div style={{ fontSize:26, fontWeight:900, color:m.color }}>{m.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Benchmark */}
          <div style={{ background:'#080A12', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:20, marginTop: isMobile ? 12 : 0 }}>
            <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.12em', color:'#5A627A', marginBottom:4 }}>SECCIÓN · BENCHMARK COMPETITIVO</div>
            <div style={{ fontSize:15, fontWeight:700, color:'#F0F2FF', marginBottom:16 }}>Movimientos clave de la semana</div>

            <div style={{ height:6, background:'rgba(255,255,255,0.08)', borderRadius:3, marginBottom:8, width:'95%' }}/>
            <div style={{ height:6, background:'rgba(255,255,255,0.05)', borderRadius:3, marginBottom:16, width:'70%' }}/>

            <div style={{ background:'rgba(139,123,255,0.05)', border:'1px solid rgba(139,123,255,0.12)', borderRadius:10, padding:12, marginBottom:14 }}>
              <svg viewBox="0 0 300 90" style={{ width:'100%', height:'auto' }}>
                <defs>
                  <linearGradient id="gv2" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#8B7BFF" stopOpacity="0.4"/>
                    <stop offset="100%" stopColor="#8B7BFF" stopOpacity="0"/>
                  </linearGradient>
                  <linearGradient id="gc2" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#5DD4D4" stopOpacity="0.3"/>
                    <stop offset="100%" stopColor="#5DD4D4" stopOpacity="0"/>
                  </linearGradient>
                </defs>
                <line x1="0" x2="300" y1="30" y2="30" stroke="rgba(255,255,255,0.04)" strokeWidth="1"/>
                <line x1="0" x2="300" y1="60" y2="60" stroke="rgba(255,255,255,0.04)" strokeWidth="1"/>
                <path d="M0 70 L40 55 L80 60 L120 40 L160 45 L200 30 L240 35 L280 20 L300 25 L300 90 L0 90 Z" fill="url(#gv2)"/>
                <path d="M0 70 L40 55 L80 60 L120 40 L160 45 L200 30 L240 35 L280 20 L300 25" fill="none" stroke="#8B7BFF" strokeWidth="1.8"/>
                <path d="M0 80 L40 72 L80 75 L120 65 L160 68 L200 55 L240 58 L280 50 L300 52 L300 90 L0 90 Z" fill="url(#gc2)"/>
                <path d="M0 80 L40 72 L80 75 L120 65 L160 68 L200 55 L240 58 L280 50 L300 52" fill="none" stroke="#5DD4D4" strokeWidth="1.5"/>
                <circle cx="200" cy="30" r="4" fill="#8B7BFF" stroke="#0D0F1A" strokeWidth="2"/>
                <line x1="200" x2="200" y1="30" y2="90" stroke="#8B7BFF" strokeWidth="1" strokeDasharray="3 3" opacity="0.4"/>
              </svg>
              <div style={{ display:'flex', gap:12, marginTop:6 }}>
                <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                  <div style={{ width:8, height:2, background:'#8B7BFF', borderRadius:1 }}/>
                  <span style={{ fontSize:9, fontWeight:700, color:'#5A627A' }}>Tu empresa</span>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:4 }}>
                  <div style={{ width:8, height:2, background:'#5DD4D4', borderRadius:1 }}/>
                  <span style={{ fontSize:9, fontWeight:700, color:'#5A627A' }}>Sector</span>
                </div>
              </div>
            </div>

            <div style={{ height:6, background:'rgba(255,255,255,0.06)', borderRadius:3, marginBottom:6, width:'88%' }}/>
            <div style={{ height:6, background:'rgba(255,255,255,0.04)', borderRadius:3, marginBottom:14, width:'55%' }}/>
            <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.1em', color:'#3D4458', fontFamily:'monospace' }}>› CONTINÚA EN P. 04</div>
          </div>

        </div>
      </div>

      {/* Botón activar grande — solo si no tiene suscripción */}
      {!isEditing && (
      <div style={{ background:'linear-gradient(135deg, rgba(139,123,255,0.2), rgba(93,212,212,0.1))', border:'1px solid rgba(139,123,255,0.3)', borderRadius:16, padding:'24px 28px', display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
        <div>
          <div style={{ fontSize:18, fontWeight:800, color:'#F0F2FF' }}>Tu primer reporte está listo — actívalo en 5 minutos</div>
          <div style={{ fontSize:12, color:'#9CA3AF', marginTop:4 }}>Sin cargo hoy · Cancela cuando quieras</div>
        </div>
        <button onClick={onActivate} disabled={loading} style={{ background:'linear-gradient(135deg,#8B7BFF,#5DD4D4)', border:'none', borderRadius:20, padding:'12px 24px', color:'#0D0F1A', fontSize:13, fontWeight:800, cursor: loading?'not-allowed':'pointer', display:'flex', alignItems:'center', gap:8, opacity: loading?0.7:1 }}>
          {loading ? <div style={{ width:16, height:16, borderRadius:'50%', border:'2px solid rgba(0,0,0,0.3)', borderTopColor:'#0D0F1A', animation:'spin 0.8s linear infinite' }} /> : null}
          ACTIVAR INTELIGENCIA — Primer reporte en 5-10 min
        </button>
      </div>
      )}
      {isEditing && (
      <div style={{ background:'rgba(110,231,164,0.06)', border:'1px solid rgba(110,231,164,0.2)', borderRadius:16, padding:'20px 28px', display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
        <div>
          <div style={{ fontSize:16, fontWeight:800, color:'#6EE7A4' }}>✓ Suscripción activa</div>
          <div style={{ fontSize:12, color:'#9CA3AF', marginTop:4 }}>Los cambios se guardarán y aplicarán al próximo reporte</div>
        </div>
        <button onClick={onSave} disabled={loading} style={{ background:'#1D9E75', border:'none', borderRadius:20, padding:'12px 24px', color:'#fff', fontSize:13, fontWeight:800, cursor: loading?'not-allowed':'pointer', opacity: loading?0.7:1 }}>
          {loading ? 'Guardando...' : 'Guardar cambios →'}
        </button>
      </div>
      )}

      {errorMsg && (
        <div style={{ background:'rgba(255,107,107,0.1)', border:'1px solid rgba(255,107,107,0.2)', borderRadius:12, padding:'12px 16px', color:'#FF6B6B', fontSize:13 }}>⚠️ {errorMsg}</div>
      )}
    </div>
  )
}

// ──────────────────────────────────────────
// SIDEBAR
// ──────────────────────────────────────────
function Sidebar({ step, setStep }: { step: number; setStep: (n: number) => void }) {
  const progress = Math.round(((step - 1) / 6) * 100)
  return (
    <aside style={{ width:268, minHeight:'100vh', background:'#0D0F1A', borderRight:'1px solid rgba(255,255,255,0.06)', display:'flex', flexDirection:'column', padding:'28px 20px', flexShrink:0 }}>
      <div style={{ marginBottom:32 }}>
        <div style={{ fontSize:10, fontWeight:700, letterSpacing:'0.12em', color:'#5A627A', marginBottom:10 }}>WIZARD · 7 PASOS</div>
        <div style={{ fontSize:22, fontWeight:800, color:'#F0F2FF', lineHeight:1.2, letterSpacing:'-0.02em' }}>Inteligencia<br />Competitiva Sectorial</div>
        <div style={{ fontSize:16, fontWeight:700, color:'#8B7BFF', marginTop:2 }}>AI Automation</div>
      </div>
      <nav style={{ display:'flex', flexDirection:'column', gap:4, marginBottom:20 }}>
        {STEPS.map(s=>{
          const done=step>s.id, active=step===s.id
          return (
            <button key={s.id} onClick={()=>setStep(s.id)} style={{ display:'flex', alignItems:'center', gap:12, padding:'10px 14px', borderRadius:12, border:'none', cursor:'pointer', textAlign:'left', background:active?'rgba(139,123,255,0.15)':'transparent', transition:'all 0.2s' }}>
              <div style={{ width:28, height:28, borderRadius:8, flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:800, background:done?'#6EE7A4':active?'#8B7BFF':'rgba(255,255,255,0.06)', color:done?'#0D0F1A':active?'#fff':'#5A627A', border:active||done?'none':'1px solid rgba(255,255,255,0.08)' }}>{done?'✓':`0${s.id}`}</div>
              <div style={{ fontSize:13, fontWeight:active?700:500, color:active?'#F0F2FF':done?'#9CA3AF':'#5A627A' }}>{s.label}</div>
              {active&&<div style={{ marginLeft:'auto', color:'#8B7BFF', fontSize:16 }}>→</div>}
            </button>
          )
        })}
      </nav>
      <div style={{ marginTop:24 }}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
          <span style={{ fontSize:10, fontWeight:700, letterSpacing:'0.08em', color:'#5A627A' }}>PROGRESO {progress}%</span>
          <span style={{ fontSize:10, color:'#5A627A' }}>≈ {Math.max(7-step,0)+1} MIN</span>
        </div>
        <div style={{ height:4, background:'rgba(255,255,255,0.06)', borderRadius:4, overflow:'hidden' }}>
          <div style={{ height:'100%', width:`${progress}%`, background:'linear-gradient(90deg,#8B7BFF,#5DD4D4)', borderRadius:4, transition:'width 0.4s' }} />
        </div>
      </div>
      <div style={{ borderTop:'1px solid rgba(255,255,255,0.06)', marginTop:16, paddingTop:16 }}>
        <a href="/dashboard" style={{ display:'flex', alignItems:'center', gap:10, padding:'12px 14px', borderRadius:12, background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)', textDecoration:'none', transition:'all 0.2s' }}>
          <div style={{ width:28, height:28, borderRadius:8, background:'rgba(139,123,255,0.15)', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8B7BFF" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
          </div>
          <span style={{ fontSize:12, fontWeight:700, color:'#8B7BFF' }}>Dashboard</span>
          <span style={{ marginLeft:'auto', color:'#5A627A', fontSize:14 }}>→</span>
        </a>
      </div>
    </aside>
  )
}

// ──────────────────────────────────────────
// BRIEFING PANEL
// ──────────────────────────────────────────
function BriefingPanel({ step, isMobile }: { step: number; isMobile: boolean }) {
  const briefings: Record<number,{title:string;next:string}> = {
    1:{title:'Toda la lógica de monitoreo se ancla aquí. Industria define los corpus de scraping; tamaño calibra benchmarking.',next:'Posicionamiento'},
    2:{title:'El motor compara tu propuesta de valor contra cada competidor para detectar copia, convergencia o diferenciación.',next:'Competidores directos'},
    3:{title:'Más amenaza = más profundidad. Ajusta los sliders con criterio: marca el espacio competitivo real.',next:'Competidores indirectos'},
    4:{title:'Los sustitutos son el 30% de la sorpresa: aquí cae el disruptor que aún no aparece en tu radar.',next:'Áreas a monitorear'},
    5:{title:'Cada área activa pipelines independientes. Activar todas no degrada el reporte; lo enriquece.',next:'Frecuencia y entrega'},
    6:{title:'Lunes a primera hora maximiza adopción ejecutiva. El briefing entra antes del primer comité.',next:'Confirmación y activación'},
    7:{title:'Briefing completo. Al activar, el motor empieza a indexar inmediatamente. Primer reporte en ~6h.',next:'Configuración lista. Activa para empezar.'},
  }
  const b=briefings[step]
  return (
    <aside style={{ width: isMobile ? '100%' : 280, minHeight: isMobile ? 'auto' : '100vh', background:'#0D0F1A', borderLeft: isMobile ? 'none' : '1px solid rgba(255,255,255,0.06)', borderTop: isMobile ? '1px solid rgba(255,255,255,0.06)' : 'none', padding:'28px 20px', flexShrink:0, display:'flex', flexDirection:'column', gap:14 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4 }}>
        <span style={{ fontSize:13, fontWeight:800, color:'#F0F2FF' }}>BRIEFING AI</span>
        <div style={{ display:'flex', alignItems:'center', gap:6 }}>
          <div style={{ width:6, height:6, borderRadius:'50%', background:'#6EE7A4' }} />
          <span style={{ fontSize:10, fontWeight:700, letterSpacing:'0.08em', color:'#6EE7A4' }}>ANALYZING</span>
        </div>
      </div>
      <div style={{ background:'rgba(139,123,255,0.08)', border:'1px solid rgba(139,123,255,0.2)', borderRadius:14, padding:'16px 14px' }}>
        <div style={{ fontSize:10, fontWeight:700, letterSpacing:'0.1em', color:'#8B7BFF', marginBottom:8 }}>PASO ACTUAL · 0{step}/07</div>
        <div style={{ fontSize:13, color:'#C4C9E2', lineHeight:1.6 }}>{b.title}</div>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
        {[['CONEXIONES','240','activas'],['SCANS / SEM','1.4M',''],['ALERTAS','12','esta sem.'],['AVANCE ONBOARDING','94','%']].map(([label,value,sub],i)=>(
          <div key={i} style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:12, padding:'12px 14px' }}>
            <div style={{ fontSize:9, fontWeight:700, letterSpacing:'0.1em', color:'#5A627A', marginBottom:6 }}>{label}</div>
            <div style={{ fontSize:22, fontWeight:800, color:'#F0F2FF', letterSpacing:'-0.02em', lineHeight:1 }}>{value} <span style={{ fontSize:11, color:'#5A627A', fontWeight:500 }}>{sub}</span></div>
          </div>
        ))}
      </div>
      <div style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:14, padding:'14px' }}>
        <div style={{ fontSize:10, fontWeight:700, letterSpacing:'0.1em', color:'#5A627A', marginBottom:8 }}>PRÓXIMO</div>
        <div style={{ fontSize:13, fontWeight:600, color:'#F0F2FF' }}>{b.next}</div>
        <div style={{ fontSize:11, color:'#5A627A', marginTop:2 }}>0{Math.min(step+1,7)}/07 · ≈ 1 min</div>
      </div>
      <div style={{ background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:14, padding:'14px' }}>
        <div style={{ fontSize:10, fontWeight:700, letterSpacing:'0.1em', color:'#5A627A', marginBottom:8 }}>AYUDA</div>
        <div style={{ fontSize:12, color:'#9CA3AF', lineHeight:1.6 }}>¿Dudas? El equipo de Omni Reports · AI Automation responde en menos de 1h en horario laboral.</div>
      </div>
      <div style={{ background:'rgba(139,123,255,0.08)', border:'1px solid rgba(139,123,255,0.2)', borderRadius:14, padding:'14px' }}>
  <div style={{ fontSize:10, fontWeight:700, letterSpacing:'0.1em', color:'#8B7BFF', marginBottom:10 }}>¿TIENES DUDAS? PREGÚNTANOS</div>
  <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
    <div style={{ display:'flex', alignItems:'center', gap:8, background:'rgba(110,231,164,0.08)', border:'1px solid rgba(110,231,164,0.15)', borderRadius:10, padding:'8px 12px', cursor:'pointer' }}>
      <div style={{ width:6, height:6, borderRadius:'50%', background:'#6EE7A4', flexShrink:0 }} />
      <div>
        <div style={{ fontSize:11, fontWeight:700, color:'#6EE7A4' }}>Agente AI</div>
        <div style={{ fontSize:10, color:'#5A627A' }}>Respuestas de inmediato</div>
      </div>
    </div>
    <div style={{ display:'flex', alignItems:'center', gap:8, background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.07)', borderRadius:10, padding:'8px 12px', cursor:'pointer' }}>
      <div style={{ width:6, height:6, borderRadius:'50%', background:'#8B7BFF', flexShrink:0 }} />
      <div>
        <div style={{ fontSize:11, fontWeight:700, color:'#C4C9E2' }}>Agente Humano</div>
        <div style={{ fontSize:10, color:'#5A627A' }}>1 hora máx</div>
      </div>
    </div>
  </div>
</div>
<div style={{ marginTop:'auto', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
  <span style={{ fontSize:10, fontFamily:'monospace', color:'#3D4458' }}>MODELO PRO-R-04 · LIVE</span>
  <span style={{ fontSize:10, color:'#5A627A', cursor:'pointer' }}>› DOCS</span>
</div>
    </aside>
  )
}

// ──────────────────────────────────────────
// TOP NAV
// ──────────────────────────────────────────
const MOBILE_NAV_HEIGHT = 52

function TopNav() {
  const [isMobile, setIsMobile] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const router = useRouter()
  const supabase = createClient()
  useEffect(() => {
    const check = () => { setIsMobile(window.innerWidth < 768); if (window.innerWidth >= 768) setMenuOpen(false) }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }
  const statusPill = (
    <div style={{ display:'flex', alignItems:'center', gap:6, background:'rgba(110,231,164,0.1)', border:'1px solid rgba(110,231,164,0.2)', borderRadius:20, padding:'4px 10px' }}>
      <div style={{ width:6, height:6, borderRadius:'50%', background:'#6EE7A4', flexShrink:0 }} />
      <span style={{ fontSize:10, fontWeight:700, letterSpacing:'0.08em', color:'#6EE7A4' }}>SETUP · LIVE</span>
    </div>
  )

  if (isMobile) {
    const item: React.CSSProperties = { display:'flex', alignItems:'center', minHeight:44, padding:'0 16px', fontSize:14, fontWeight:600, color:'#C4C9E2', textDecoration:'none', background:'none', border:'none', width:'100%', textAlign:'left', cursor:'pointer' }
    return (
      <div style={{ position:'sticky', top:0, zIndex:50, flexShrink:0 }}>
        <div style={{ borderBottom:'1px solid rgba(255,255,255,0.06)', background:'#0D0F1A', height:MOBILE_NAV_HEIGHT, padding:'0 16px', display:'flex', alignItems:'center', justifyContent:'space-between', gap:8 }}>
          <img src="/logo-full.png" alt="Omni Reports" style={{ height:28, width:'auto' }} />
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            {statusPill}
            <button onClick={() => setMenuOpen(o => !o)} aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={menuOpen}
              style={{ width:44, height:44, display:'flex', alignItems:'center', justifyContent:'center', background:'none', border:'none', color:'#C4C9E2', fontSize:22, cursor:'pointer', margin:'0 -10px 0 0' }}>
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
        {menuOpen && (
          <div style={{ position:'absolute', top:MOBILE_NAV_HEIGHT, left:0, right:0, background:'#0D0F1A', borderBottom:'1px solid rgba(255,255,255,0.1)', boxShadow:'0 12px 24px rgba(0,0,0,0.4)', padding:'6px 0' }}>
            <Link href="/dashboard" onClick={() => setMenuOpen(false)} style={item}>Dashboard</Link>
            <Link href="/cuenta" onClick={() => setMenuOpen(false)} style={item}>Mi cuenta</Link>
            <button onClick={handleLogout} style={{ ...item, color:'#F28B8B' }}>Cerrar sesión</button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ borderBottom:'1px solid rgba(255,255,255,0.06)', background:'#0D0F1A', flexShrink:0, padding:'0 24px', height:56, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
      <div style={{ display:'flex', alignItems:'center', gap:10 }}>
        <img src="/logo-full.png" alt="Omni Reports" style={{ height:34, width:'auto' }} />
        <div style={{ fontSize:10, color:'#5A627A' }}>Inteligencia Competitiva · AI</div>
      </div>
      <div style={{ display:'flex', alignItems:'center', gap:12 }}>
        {statusPill}
        <div style={{ display:'flex', gap:4, background:'rgba(255,255,255,0.05)', borderRadius:20, padding:4 }}>
          <button style={{ padding:'4px 10px', borderRadius:16, border:'none', background:'#8B7BFF', color:'#fff', fontSize:11, fontWeight:700, cursor:'pointer' }}>ES</button>
          <button style={{ padding:'4px 10px', borderRadius:16, border:'none', background:'transparent', color:'#5A627A', fontSize:11, fontWeight:700, cursor:'pointer' }}>EN</button>
        </div>
        <Link href="/cuenta" style={{ color:'#9CA3AF', fontSize:11, fontWeight:700, textDecoration:'none' }}>
          Mi cuenta
        </Link>
        <button onClick={handleLogout} style={{ background:'transparent', border:'1px solid rgba(255,255,255,0.1)', borderRadius:20, padding:'6px 14px', color:'#9CA3AF', fontSize:11, fontWeight:700, cursor:'pointer' }}>
          Cerrar sesión
        </button>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────
// MAIN
// ──────────────────────────────────────────
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false)
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])
  return isMobile
}

export default function OnboardingPage() {
  const router = useRouter()
  const supabase = createClient()
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [dataLoaded, setDataLoaded] = useState(false)
  const [existingChecked, setExistingChecked] = useState(false)
  const [projectIdParam, setProjectIdParam] = useState<string | null>(null)
  const dashPath = projectIdParam ? `/dashboard?projectId=${encodeURIComponent(projectIdParam)}` : '/dashboard'
  // Por defecto NO partner: si el fetch de accountType falla o no confirma 'PARTNER',
  // el flujo debe degradar al comportamiento original (checkout), nunca al de skip.
  const [accountType, setAccountType] = useState<string>('STANDARD')
  const [autocompleteUsesLeft, setAutocompleteUsesLeft] = useState(8)
  const [showTutorial, setShowTutorial] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const isMobile = useIsMobile()
  const mainRef = React.useRef<HTMLElement>(null)
  const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://reports-pro-production.up.railway.app'

  const [data, setData] = useState<any>({
    companyName:'', brand:'', website:'', industry:'', companySize:'', targetMarket:'', ciudad:'', pais:'México',
    socialMedia:{ ig:'', fb:'', tt:'', yt:'', li:'', x:'' },
    mainProducts:'', tags:[], pitch:'',
    differentiators:[], products:[emptyProduct()], presenceScope:'Nacional', countries:[],
    directCompetitors:[emptyCompetitor()],
    indirectCompetitors:[emptyIndirect()],
    monitorAreas: AREAS.filter(a=>a.on).map(a=>a.id),
    areaDepth:{},
    frequency:'WEEKLY', annualBilling:false,
    deliveryDay:0, deliveryTime:0, deliveryChannel:'EMAIL',
    deliveryEmail:'', deliveryPhone:'',
  })

  const set = (key: string, val: any) => setData((prev: any) => ({ ...prev, [key]: typeof val === 'function' ? val(prev[key]) : val }))

  const runAutocomplete = async (nombre: string, sitioWeb: string, tipo: 'company' | 'competitor'): Promise<any | null> => {
    if (autocompleteUsesLeft <= 0) {
      throw new Error('Alcanzaste el límite de autocompletados para esta sesión')
    }
    setAutocompleteUsesLeft(prev => prev - 1)
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) throw new Error('Sesión no válida')

    const res = await fetch(`${BACKEND}/api/onboarding/autocomplete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + session.access_token,
      },
      body: JSON.stringify({ nombre, sitioWeb, tipo }),
    })
    const json = await res.json()
    if (!res.ok || !json.success) {
      throw new Error(json.error || 'No pudimos completar el autocompletado')
    }
    gtmEvent('onboarding_autocomplete', { step, step_name: STEPS[step - 1]?.label, tipo })
    return json.data
  }

  // Scroll al top cuando cambia el step
  useEffect(() => {
    const el = document.getElementById('onboarding-main')
    if (el) el.scrollTop = 0
  }, [step])

  // GTM: un evento por paso visto. Si la URL trae ?step=N, el primer render (step=1) se omite para no
  // contar un paso 1 falso; el efecto de carga aplica N y este efecto vuelve a correr con el paso real.
  const lastTrackedStep = useRef<number | null>(null)
  useEffect(() => {
    if (lastTrackedStep.current === null) {
      const fromUrl = parseInt(new URLSearchParams(window.location.search).get('step') || '', 10)
      if (fromUrl && fromUrl !== step) { lastTrackedStep.current = -1; return }
    }
    if (lastTrackedStep.current === step) return
    lastTrackedStep.current = step
    gtmEvent('onboarding_step_view', { step, step_name: STEPS[step - 1]?.label, is_editing: isEditing })
  }, [step, isEditing])

  // Meta: eventos personalizados del brief (BriefStarted / BriefCompleted), una vez por usuario+proyecto y con
  // event_id estable para deduplicar. Solo en un brief nuevo (no al editar). Llevan los utm_* de la primera visita.
  const trackBrief = (name: BriefEventName, stepNum?: number) => {
    const ev = buildBriefEvent(name, { userId, projectId: projectIdParam, step: stepNum }, getCampaign())
    trackMeta(ev.eventName, ev.metaParams, { once: ev.onceKey, eventID: ev.eventID, custom: true })
  }
  useEffect(() => {
    if (step === 1 && userId && existingChecked && !isEditing) trackBrief('BriefStarted', 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, userId, existingChecked, isEditing])

  // Cargar datos existentes del proyecto y step inicial de URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const initialStep = params.get('step')
    if (initialStep) setStep(parseInt(initialStep))
    const projectIdFromUrl = params.get('projectId')
    setProjectIdParam(projectIdFromUrl)

    // accountType, en llamada independiente del flujo condicional de loadExisting():
    // GET /api/dashboard/:userId (usado abajo) solo devuelve el proyecto MÁS RECIENTE
    // del usuario, así que loadExisting() puede retornar temprano cuando projectIdParam
    // no coincide con ese proyecto (p.ej. un partner abriendo un proyecto que no es el
    // más reciente). accountType debe resolverse de todas formas, sin depender de esos
    // returns. Si falla o no confirma 'PARTNER', se queda en su valor por defecto
    // 'STANDARD' (no-partner), que es el comportamiento original (redirige a /checkout
    // al activar).
    const loadAccountType = async (session: any) => {
      try {
        const accRes = await fetch(`${BACKEND}/api/account/${session.user.id}`, {
          headers: { 'Authorization': 'Bearer ' + session.access_token }
        })
        if (accRes.ok) {
          const accData = await accRes.json()
          if (accData?.user?.accountType) setAccountType(accData.user.accountType)
        }
      } catch(e) { console.error('Error cargando accountType:', e) }
    }

    const loadExisting = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setUserId(user.id)
      const tutorialKey = `omnireports_tutorial_onboarding_competitive_${user.id}`
      if (!initialStep && !hasSeenTutorial(tutorialKey)) setShowTutorial(true)

      // Se dispara antes del bloque de abajo (que tiene los early-return de
      // dash.project) para que accountType nunca dependa de esos returns.
      loadAccountType(session)

      try {
        const res = await fetch(dashboardUrl(BACKEND, session.user.id, projectIdFromUrl), {
          headers: { 'Authorization': 'Bearer ' + session.access_token }
        })
        const dash = await res.json()
        if (!dash?.project) { setDataLoaded(true); return }
        // Con ?projectId= el backend devuelve ESE proyecto (validando propiedad), así que
        // editar una empresa que no es la más reciente precarga sus propios datos.
        // Solo es edición si tiene setup completo con nombre real
        const hasRealSetup = dash?.setup?.companyName &&
          dash.setup.companyName !== 'Sin nombre' &&
          dash.setup.companyName.trim() !== ''
        if (hasRealSetup) setIsEditing(true)
        const s = dash.setup || {}
        const ctx = typeof s.additionalContext === 'string' ? JSON.parse(s.additionalContext || '{}') : (s.additionalContext || {})
        // DAYS y TIMES para convertir strings a índices
        const DAYS_LIST = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom']
        const TIMES_LIST = ['06:00','07:00','08:00','09:00','12:00','15:00','18:00','21:00']
        const dayIdx = ctx.deliveryDay ? DAYS_LIST.indexOf(ctx.deliveryDay) : -1
        const timeIdx = ctx.deliveryTime ? TIMES_LIST.indexOf(ctx.deliveryTime) : -1

        setData((prev: any) => ({
          ...prev,
          companyName: s.companyName || prev.companyName,
          brand: ctx.brand || prev.brand,
          website: s.website || prev.website,
          industry: s.industry || prev.industry,
          companySize: ctx.companySize || prev.companySize,
          targetMarket: s.targetMarket || ctx.targetMarket || prev.targetMarket,
          ciudad: s.city || prev.ciudad,
          pais: s.country || prev.pais,
          mainProducts: (s.mainProducts || []).join(', ') || prev.mainProducts,
          tags: (ctx.tags && ctx.tags.length > 0) ? ctx.tags : prev.tags,
          pitch: ctx.pitch || prev.pitch,
          differentiators: ctx.differentiators || prev.differentiators,
          products: ctx.products?.length ? ctx.products : prev.products,
          presenceScope: ctx.presenceScope || prev.presenceScope,
          areaDepth: (ctx.areaDepth && Object.keys(ctx.areaDepth).length > 0) ? ctx.areaDepth : prev.areaDepth,
          countries: ctx.countries || prev.countries,
          directCompetitors: ctx.directCompetitors?.length ? ctx.directCompetitors : prev.directCompetitors,
          indirectCompetitors: ctx.indirectCompetitors?.length ? ctx.indirectCompetitors : prev.indirectCompetitors,
          deliveryEmail: dash.project.deliveryEmail || prev.deliveryEmail,
          frequency: dash.project.frequency || prev.frequency,
          monitorAreas: s.focusAreas?.length ? s.focusAreas : prev.monitorAreas,
          deliveryChannel: ctx.deliveryChannel || prev.deliveryChannel,
          deliveryDay: dayIdx >= 0 ? dayIdx : prev.deliveryDay,
          deliveryTime: timeIdx >= 0 ? timeIdx : prev.deliveryTime,
          deliveryPhone: ctx.deliveryPhone || prev.deliveryPhone,
          socialMedia: {
            ig: s.instagramUrl || prev.socialMedia?.ig || '',
            fb: s.facebookUrl || prev.socialMedia?.fb || '',
            tt: s.tiktokUrl || prev.socialMedia?.tt || '',
            yt: prev.socialMedia?.yt || '',
            li: s.linkedinUrl || prev.socialMedia?.li || '',
            x: s.twitterUrl || prev.socialMedia?.x || '',
          },
        }))
      } catch(e) { console.error('Error cargando datos:', e) }
    }
    loadExisting().finally(() => setExistingChecked(true))
  }, [])

  const saveProgress = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      await fetch(`${BACKEND}/api/onboarding/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session.access_token },
        body: JSON.stringify({
          userId: session.user.id,
          ...data,
          deliveryDay: DAYS[data.deliveryDay],
          deliveryTime: TIMES[data.deliveryTime],
          projectId: projectIdParam,
        })
      })
    } catch(e) { console.error('Error guardando:', e) }
  }

  const handleSave = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      await saveProgress()
      gtmEvent('onboarding_save', { step, step_name: STEPS[step - 1]?.label, is_editing: isEditing })
      router.push(dashPath)
    } catch(e: any) {
      gtmEvent('onboarding_error', { step, step_name: STEPS[step - 1]?.label, action: 'save', message: String(e?.message || '').slice(0, 100) })
      setErrorMsg(e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleActivate = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const user = session?.user
      if (!session || !user) throw new Error('No hay sesión activa')

      // Si ya tiene proyecto real, solo guardar sin generar reporte
      if (isEditing) {
        await saveProgress()
        router.push(dashPath)
        return
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/onboarding/competitive`, {
        method:'POST',
        headers:{'Content-Type':'application/json', 'Authorization': 'Bearer ' + session.access_token},
        body: JSON.stringify({
          userId: user.id,
          companyName: data.companyName || data.brand,
          ...data,
          deliveryDay: DAYS[data.deliveryDay],
          deliveryTime: TIMES[data.deliveryTime],
          projectId: projectIdParam,
        })
      })
      const res = await response.json()
      if (!response.ok) throw new Error(res.error || 'Error al activar')
      posthog.capture('onboarding_completed', {
        company_name: data.companyName || data.brand,
        industry: data.industry,
        frequency: data.frequency,
        delivery_channel: data.deliveryChannel,
        direct_competitors: (data.directCompetitors || []).filter((c: any) => c.name).length,
        monitor_areas: (data.monitorAreas || []).length,
        is_editing: isEditing,
      })
      if (!isEditing) trackBrief('BriefCompleted')
      gtmEvent('onboarding_complete', {
        ...getCampaign(),
        plan: String(data.frequency || 'WEEKLY').toLowerCase(),
        billing: data.annualBilling ? 'annual' : 'monthly',
        direct_competitors: (data.directCompetitors || []).filter((c: any) => c.name).length,
        monitor_areas: (data.monitorAreas || []).length,
        is_editing: isEditing,
      })
      if (isEditing) {
        router.push(dashPath)
      } else if (res.freeFullReportAvailable) {
        // Código de acceso completo con su primer reporte gratis sin usar: sin cobro,
        // genera su reporte desde el dashboard; los siguientes sí requieren plan.
        router.push(dashPath)
      } else if (projectIdParam && accountType === 'PARTNER') {
        // Proyecto adicional creado vía "Nuevo proyecto", confirmado por accountType
        // (GET /api/account/:userId) — no basta con la presencia de projectId en la
        // URL, que un usuario STANDARD podría añadir a mano. Sin costo, sin checkout.
        router.push(dashPath)
      } else {
        // El plan y el ciclo elegidos aquí llegan preseleccionados al checkout.
        const plan = String(data.frequency || 'WEEKLY').toLowerCase()
        const billing = data.annualBilling ? 'annual' : 'monthly'
        router.push(`/checkout?plan=${plan}&billing=${billing}${res.projectId ? `&projectId=${res.projectId}` : ''}`)
      }
    } catch (err: any) {
      gtmEvent('onboarding_error', { step, step_name: STEPS[step - 1]?.label, action: 'activate', message: String(err?.message || '').slice(0, 100) })
      setErrorMsg(err.message)
      setLoading(false)
    }
  }

  const stepContent: Record<number, React.ReactNode> = {
    1: <Step1 data={data} set={set} runAutocomplete={runAutocomplete} />,
    2: <Step2 data={data} set={set} />,
    3: <Step3 data={data} set={set} runAutocomplete={runAutocomplete} />,
    4: <Step4 data={data} set={set} />,
    5: <Step5 data={data} set={set} />,
    6: <Step6 data={data} set={set} isMobile={isMobile} />,
    7: <Step7 data={data} loading={loading} onActivate={handleActivate} onSave={handleSave} errorMsg={errorMsg} isEditing={isEditing} isMobile={isMobile} />,
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', minHeight:'100vh', background:'#0D0F1A', color:'#F0F2FF', fontFamily:'"Plus Jakarta Sans", system-ui, sans-serif', overflowX:'hidden', maxWidth:'100vw' }}>
      <style>{`* { box-sizing: border-box; margin:0; padding:0; } input, textarea, select, button { font-family: inherit; } @keyframes spin { to { transform: rotate(360deg); } } #onboarding-main::-webkit-scrollbar { display: none; } #onboarding-main { -ms-overflow-style: none; scrollbar-width: none; } textarea::-webkit-scrollbar { display: none; } textarea { -ms-overflow-style: none; scrollbar-width: none; } button:active { opacity: 0.7 !important; transform: scale(0.97); transition: opacity 0.1s, transform 0.1s; } a:active { opacity: 0.7 !important; transform: scale(0.97); }`}</style>
      <TopNav />
      <div style={{ display:'flex', flex:1, flexDirection: isMobile ? 'column' : 'row', overflow: isMobile ? 'visible' : 'hidden', height: isMobile ? 'auto' : 'calc(100vh - 56px)' }}>
        {!isMobile && <Sidebar step={step} setStep={setStep} />}
        {isMobile && (
          <div style={{ position:'sticky', top:MOBILE_NAV_HEIGHT, zIndex:40, background:'#0D0F1A', borderBottom:'1px solid rgba(255,255,255,0.06)', padding:'10px 16px' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <span style={{ fontSize:12, fontWeight:700, color:'#F0F2FF' }}>{STEPS[step-1]?.label}</span>
              <span style={{ fontSize:10, fontWeight:700, color:'#5A627A' }}>{step}/7</span>
            </div>
            {/* Shortcut numeros de pasos */}
            <div style={{ display:'flex', gap:6, marginBottom:8 }}>
              {[1,2,3,4,5,6,7].map(n => (
                <button key={n} onClick={()=>{
                  setStep(n)
                  setTimeout(()=>{
                    document.getElementById('step-top')?.scrollIntoView({behavior:'smooth'})
                    window.scrollTo({top:0,behavior:'smooth'})
                  },50)
                }} style={{ flex:1, padding:'5px 0', borderRadius:8, border:'1px solid', fontSize:11, fontWeight:700, cursor:'pointer', textAlign:'center' as const, background: step===n ? '#8B7BFF' : 'rgba(255,255,255,0.04)', borderColor: step===n ? '#8B7BFF' : 'rgba(255,255,255,0.08)', color: step===n ? '#fff' : '#5A627A' }}>{n}</button>
              ))}
            </div>
            <div style={{ height:3, background:'rgba(255,255,255,0.06)', borderRadius:4, overflow:'hidden' }}>
              <div style={{ height:'100%', width:`${Math.round(((step-1)/6)*100)}%`, background:'linear-gradient(90deg,#8B7BFF,#5DD4D4)', borderRadius:4, transition:'width 0.4s' }} />
            </div>
          </div>
        )}
        <main id='onboarding-main' style={{ flex:1, height: isMobile ? 'auto' : '100%', overflowY: isMobile ? 'visible' : 'scroll', padding: isMobile ? '20px 16px 160px' : '32px 36px' }}>
          <span id='step-top'/>
          {stepContent[step]}
          {/* Navegación */}
          <div style={{ background:'linear-gradient(0deg, #0D0F1A 80%, transparent)', padding:'20px 0 0', display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:32 }}>
            <button onClick={()=>{if(step>1){setStep(step-1)}else{router.push(dashPath)};}} style={{ display:'flex', alignItems:'center', gap:8, background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', borderRadius:20, padding:'10px 20px', color:'#9CA3AF', fontSize:13, fontWeight:600, cursor:'pointer' }}>
              ← {step===1?'Cancelar':'Atrás'}
            </button>
            <div style={{ display:'flex', gap:10 }}>

              {step<7 ? (
                <button onClick={async ()=>{
                  setSaving(true);
                  await saveProgress();
                  setSaving(false);
                  setSaved(true);
                  posthog.capture('onboarding_step_completed', {
                    step,
                    step_label: STEPS[step - 1]?.label,
                    company_name: data.companyName,
                    industry: data.industry,
                  });
                  setTimeout(()=>{
                    setSaved(false);
                    setStep(step+1);
                    setTimeout(()=>{
                      document.getElementById('step-top')?.scrollIntoView({behavior:'smooth'});
                      document.getElementById('onboarding-main')?.scrollTo({top:0,behavior:'smooth'});
                      window.scrollTo({top:0,behavior:'smooth'});
                    },50);
                  }, 600);
                }} disabled={saving} style={{ background: saved ? '#6EE7A4' : '#8B7BFF', border:'none', borderRadius:20, padding:'10px 24px', color: saved ? '#0D0F1A' : '#fff', fontSize:13, fontWeight:700, cursor: saving ? 'wait' : 'pointer', display:'flex', alignItems:'center', gap:6, transition:'background 0.2s, color 0.2s', opacity: saving ? 0.8 : 1 }}>
                  {saving ? '⏳ Guardando...' : saved ? '✓ Guardado' : 'Continuar →'}
                </button>
              ) : (
                <button onClick={()=>{}} disabled style={{ background:'rgba(139,123,255,0.1)', border:'1px solid rgba(139,123,255,0.2)', borderRadius:20, padding:'10px 24px', color:'#8B7BFF', fontSize:13, fontWeight:700, cursor:'default', display:'flex', alignItems:'center', gap:6 }}>
                  ↑ Activa arriba
                </button>
              )}
            </div>
          </div>
        </main>
        <BriefingPanel step={step} isMobile={isMobile} />
      </div>

      <button
        onClick={() => setShowTutorial(true)}
        title="Ver tutorial de este formulario"
        style={{ position:'fixed', bottom: isMobile ? 144 : 92, right:24, zIndex:60, width:44, height:44, borderRadius:'50%', background:'#1A1730', border:'1px solid rgba(255,255,255,0.15)', color:'#8B7BFF', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', boxShadow:'0 4px 16px rgba(0,0,0,0.4)' }}>
        <HelpCircle size={20} />
      </button>

      {showTutorial && userId && (
        <TutorialModal
          steps={competitiveOnboardingTutorialSteps}
          storageKey={`omnireports_tutorial_onboarding_competitive_${userId}`}
          onClose={() => setShowTutorial(false)}
        />
      )}
    </div>
  )
}