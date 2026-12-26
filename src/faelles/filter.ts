import { ARKIVSTATUS, HOEJ_RELEVANS, type Fund, type Note, type Spoergsmaal } from './typer'
import { normaliser } from './tekst'

/** Samme regler som SQL'en i src/worker/fund.ts. tests/api.test.ts sammenligner de to. */
export function passer(f: Fund, noter: Note[], s: Spoergsmaal, siden: string, nu: Date): boolean {
  const ark = ARKIVSTATUS.includes(f.status)
  if (s.visning === 'arkiv' ? !ark : s.visning !== 'soeg' && s.visning !== 'gemte' && ark) return false
  if (s.visning === 'nye' && (f.manuel || !(f.registreret > siden))) return false
  if (s.visning === 'doegn' && !(f.registreret > new Date(+nu - 864e5).toISOString())) return false
  if (s.visning === 'gemte' && !f.gemt) return false
  if (s.visning === 'opfoelgning' && f.status !== 'opfoelgning') return false
  if (s.visning === 'profil' && !f.match.some(m => m.profil === s.profil)) return false
  if (s.visning === 'soeg') {
    const ord = normaliser(s.q ?? '').split(/\s+/).filter(Boolean).slice(0, 6)
    const t = [f.overskrift, f.tekst, f.afsenderNavn, f.afsenderHandle, f.forum, ...noter.map(n => n.tekst)].filter(Boolean).map(x => normaliser(x!))
    if (!ord.length || !ord.every(o => t.some(x => x.includes(o)))) return false
  }
  switch (s.filter) {
    case 'alle': return true
    case 'ulaeste': return f.status === 'ulaest'
    case 'manuel': return f.manuel
    case 'aktivitet': return f.hoejAktivitet
    case 'relevans': return (f.score ?? 0) >= HOEJ_RELEVANS
  }
  return s.filter.startsWith('p:') ? f.platform === s.filter.slice(2) && !f.manuel : f.status === s.filter.slice(2)
}

export function sorter(a: Fund, b: Fund, efterDato: boolean): number {
  if (efterDato && a.opfoelgning !== b.opfoelgning) return a.opfoelgning === null ? 1 : b.opfoelgning === null ? -1 : a.opfoelgning < b.opfoelgning ? -1 : 1
  return a.registreret === b.registreret ? b.id - a.id : a.registreret < b.registreret ? 1 : -1
}
