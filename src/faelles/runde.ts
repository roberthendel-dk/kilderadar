import type { Kilde } from './typer'
import { dag, dageMellem, plusDage, visDato } from './tid'

export type Orden = 'prioritet' | 'platform' | 'omraade'

/** Den dag kilden skal ses næste gang, når den er set på `fra` */
export function naesteDag(fra: string, hyppighed: number): string {
  if (hyppighed > 0) return plusDage(fra, hyppighed)
  let d = plusDage(fra, 1)
  while ([0, 6].includes(new Date(d + 'T12:00:00Z').getUTCDay())) d = plusDage(d, 1)
  return d
}
export const mangler = (k: Kilde, idag: string) => k.aktiv && !k.idag && k.naeste <= idag

/** Antal dage over tiden. Regnes fra seneste gennemgang, så "spring over" ikke skjuler forsinkelsen */
export function forsinket(k: Kilde, idag: string): number {
  if (!k.aktiv || !k.sidst || k.idag === 'gennemgaaet') return 0
  return Math.max(0, dageMellem(naesteDag(dag(new Date(k.sidst)), k.hyppighed), idag))
}
export function statusTekst(k: Kilde, idag: string, nu = new Date()): { t: string; slags: 'klar' | 'sen' | 'mangler' | 'rolig' } {
  if (!k.aktiv) return { t: 'På pause', slags: 'rolig' }
  if (k.idag === 'gennemgaaet') return { t: 'Set i dag', slags: 'klar' }
  if (k.idag === 'sprunget_over') return { t: 'Sprunget over i dag', slags: 'rolig' }
  const n = forsinket(k, idag)
  if (n) return { t: n === 1 ? '1 dag forsinket' : `${n} dage forsinket`, slags: 'sen' }
  if (k.naeste <= idag) return { t: 'Skal ses i dag', slags: 'mangler' }
  const d = visDato(k.naeste, nu)
  return { t: 'Næste gang ' + d, slags: 'rolig' }
}
export function ordn(l: Kilde[], o: Orden, idag: string, platforme: string[]): Kilde[] {
  const pl = (k: Kilde) => { const i = platforme.indexOf(k.platform); return i < 0 ? 99 : i }
  return [...l].sort((a, b) =>
    (o === 'platform' ? pl(a) - pl(b) : o === 'omraade' ? (a.omraade ?? 'Å').localeCompare(b.omraade ?? 'Å', 'da') : 0) ||
    a.prioritet - b.prioritet || forsinket(b, idag) - forsinket(a, idag) || a.navn.localeCompare(b.navn, 'da') || a.id - b.id)
}
export interface Runde { koe: Kilde[]; set: number; sprunget: number; ialt: number }
export function runde(l: Kilde[], o: Orden, platform: string | null, idag: string, platforme: string[]): Runde {
  const m = platform ? l.filter(k => k.platform === platform) : l
  const set = m.filter(k => k.idag === 'gennemgaaet').length, sprunget = m.filter(k => k.idag === 'sprunget_over').length
  const koe = ordn(m.filter(k => mangler(k, idag)), o, idag, platforme)
  return { koe, set, sprunget, ialt: set + sprunget + koe.length }
}
