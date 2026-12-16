'use client'
// Guarda en localStorage (primera parte, 90 días) los utm_*, gclid y fbclid de la primera visita con campaña.
// Se monta en el layout raíz para cubrir la Home y entradas directas a /register. No renderiza nada.
import { useEffect } from 'react'
import { captureCampaignFromUrl } from '@/lib/campaign'

export default function CampaignCapture() {
  useEffect(() => { captureCampaignFromUrl() }, [])
  return null
}
