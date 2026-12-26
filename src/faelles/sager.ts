import type { Forslag, Fund, Statistik, Statistikrad, Status } from './typer'
import { samledeISag, tilMFund, uafhaengige, visEmne } from './moenstre'
import { dag, plusDage } from './tid'

/** Bygger det, der vises, ud fra opslagene, som de er nu. Fælles for server og demo */
export function lavForslag(raa: { id: number; steder: string[]; emner: string[]; ider: number[] }[], alle: Fund[], min: number): { forslag: Forslag[]; faldet: number[] } {
  const m = new Map(alle.map(f => [f.id, f])), forslag: Forslag[] = [], faldet: number[] = []
  for (const x of raa) {
    const fund = x.ider.map(id => m.get(id)).filter((f): f is Fund => !!f && f.status !== 'irrelevant' && !f.slettet), mf = fund.map(tilMFund), u = uafhaengige(mf)
    if (u.antal < min || samledeISag(mf)) { faldet.push(x.id); continue }
    const antal = new Map<number, { id: number; titel: string; n: number }>()
    for (const s of fund.flatMap(f => f.sager)) antal.set(s.id, { ...s, n: (antal.get(s.id)?.n ?? 0) + 1 })
    const sag = [...antal.values()].sort((a, b) => b.n - a.n)[0], tekster = mf.map(f => f.tekst)
    forslag.push({
      id: x.id, steder: x.steder, emner: [...new Set(x.emner.map(e => visEmne(e, tekster)))], uafhaengige: u.antal, kopier: u.kopier, sag: sag ? { id: sag.id, titel: sag.titel } : null,
      fund: fund.sort((a, b) => ((a.offentliggjort ?? a.registreret) < (b.offentliggjort ?? b.registreret) ? 1 : -1)),
    })
  }
  return { forslag, faldet }
}

export const STATISTIKDAGE = [7, 14, 30]
export interface Talraekke { id: number; tid: string; manuel: boolean; status: Status; gemt: boolean; sag: boolean }
/** Et fund er brugt, når journalisten har gjort noget aktivt med det */
export const erBrugt = (x: { status: Status; gemt: boolean; sag: boolean }) => x.gemt || x.sag || ['interessant', 'opfoelgning', 'research', 'artikelide', 'publiceret'].includes(x.status)

export function optaelStatistik(dage: number, l: Talraekke[], profiler: { id: number; navn: string }[], match: { fund: number; profil: number; ord: string }[], sager: string[], nu: Date): Statistik {
  const i = dag(nu), pr = [...Array(dage)].map((_, n) => ({ dag: plusDage(i, n - dage + 1), fund: 0, brugt: 0 })), nr = new Map(pr.map(x => [x.dag, x]))
  const inde = l.filter(x => nr.has(dag(new Date(x.tid)))), auto = inde.filter(x => !x.manuel), m = new Map(auto.map(x => [x.id, x]))
  for (const x of auto) { const d = nr.get(dag(new Date(x.tid)))!; d.fund++; if (erBrugt(x)) d.brugt++ }
  const rad = (navn: string, ider: Set<number>): Statistikrad => { const f = [...ider].map(id => m.get(id)!); return { navn, fund: f.length, brugt: f.filter(erBrugt).length, irrelevant: f.filter(x => !erBrugt(x) && x.status === 'irrelevant').length } }
  const saml = <K,>(noegle: (x: (typeof match)[number]) => K) => { const u = new Map<K, Set<number>>(); for (const x of match) if (m.has(x.fund)) { const k = noegle(x); (u.get(k) ?? u.set(k, new Set()).get(k)!).add(x.fund) } return u }
  const p = saml(x => x.profil), o = saml(x => x.ord), efter = (a: Statistikrad, b: Statistikrad) => b.brugt - a.brugt || b.fund - a.fund || a.navn.localeCompare(b.navn, 'da')
  return {
    dage, pr, ialt: auto.length, brugt: auto.filter(erBrugt).length, irrelevant: auto.filter(x => !erBrugt(x) && x.status === 'irrelevant').length, ulaest: auto.filter(x => x.status === 'ulaest' && !erBrugt(x)).length, egne: inde.length - auto.length,
    historier: sager.filter(t => nr.has(dag(new Date(t)))).length,
    profiler: profiler.filter(x => p.has(x.id)).map(x => rad(x.navn, p.get(x.id)!)), ord: [...o].map(([navn, s]) => rad(navn, s)).sort(efter).slice(0, 15),
  }
}
