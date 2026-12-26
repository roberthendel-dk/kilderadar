import type { Fund } from './typer'
import { flad } from './regler'

/** Regler for "Mulige historier". Ren kode, som både Worker og demo bruger. Appen foreslår, og journalisten afgør. */
export interface Graenser { afsendere: number; timer: number }
export const STANDARDGRAENSER: Graenser = { afsendere: 3, timer: 72 }
export const TIMEVALG = [24, 48, 72, 168]

export interface MFund { id: number; platform: string; afsenderId: string | null; navn: string | null; forum: string | null; tekst: string; link: string | null; linkTitel?: string | null; tid: string; sager: number[] }
export interface Gruppe { sted: string; emne: string; fund: number[] }
export interface Moenster { steder: string[]; emner: string[]; fund: number[]; uafhaengige: number }

/** Ord som "kommune" og "politiet" går igen i alt lokalstof og siger ikke, at to opslag handler om det samme */
export function erBredt(emne: string, institutioner: string[]): boolean {
  const e = flad(emne.replace(/\*$/, '')).trim()
  return institutioner.some(i => { const n = flad(i.replace(/\*$/, '')).trim(); return e.startsWith(n) || (n.startsWith(e) && n.length - e.length <= 3) })
}

const ORDLISTE = (t: string) => new Set(flad(t.replace(/https?:\/\/\S+/g, ' ')).trim().split(' ').filter(Boolean))
/** Genopslag og næsten ens tekster. Korte tekster skal være helt ens, for "Ulykke i Haslev" kan to skrive uafhængigt */
function ens(a: Set<string>, b: Set<string>): boolean {
  const [lille, stor] = a.size <= b.size ? [a, b] : [b, a]
  if (!lille.size) return false
  let f = 0; for (const x of lille) if (stor.has(x)) f++
  if (lille.size < 6) return f === lille.size && stor.size === lille.size
  return f / (a.size + b.size - f) >= .7 || (lille.size >= 8 && f / lille.size >= .9)
}

/** Samler opslag, der ikke er uafhængige: samme afsender, samme tekst eller det samme link uden egne ord */
export function uafhaengige(l: MFund[]): { antal: number; kopier: number[] } {
  const s = [...l].sort((a, b) => (a.tid < b.tid ? -1 : a.tid > b.tid ? 1 : a.id - b.id)), far = s.map((_, i) => i), rod = (i: number): number => (far[i] === i ? i : (far[i] = rod(far[i])))
  const ord = s.map(f => ORDLISTE(f.tekst)), navn = s.map(f => (f.navn ? flad(f.navn).trim() : '')), kopier: number[] = []
  for (let i = 0; i < s.length; i++) for (let j = 0; j < i; j++) {
    const a = s[i], b = s[j]
    // Uden afsender ved vi ikke, om det er den samme. Så tæller en gruppe eller platform kun én gang
    const samme = a.afsenderId && b.afsenderId ? a.afsenderId === b.afsenderId : navn[i] && navn[j] ? navn[i] === navn[j] : !navn[i] && !navn[j] && a.platform === b.platform && a.forum === b.forum
    const kopi = !samme && (ens(ord[i], ord[j]) || (!!a.link && a.link === b.link && Math.min(ord[i].size, ord[j].size) < 6) || (!ord[i].size && !ord[j].size))
    if (kopi && !kopier.includes(a.id)) kopier.push(a.id)
    if (samme || kopi) far[rod(i)] = rod(j)
  }
  return { antal: s.filter((_, i) => rod(i) === i).length, kopier }
}

const overlap = (a: number[], b: number[]) => { const s = new Set(a); return b.filter(x => s.has(x)).length }
/** Grupper af sted og emne bliver til forslag. Handler to grupper om de samme opslag, bliver de til ét */
export function findMoenstre(grupper: Gruppe[], fund: MFund[], min: number): Moenster[] {
  const m = new Map(fund.map(f => [f.id, f])), ud: { steder: Map<string, number>; emner: Map<string, number>; fund: number[] }[] = []
  const gode = grupper.map(g => ({ ...g, fund: g.fund.filter(id => m.has(id)) })).filter(g => g.fund.length >= min && uafhaengige(g.fund.map(id => m.get(id)!)).antal >= min).sort((a, b) => b.fund.length - a.fund.length)
  for (const g of gode) {
    const x = ud.find(u => overlap(u.fund, g.fund) / Math.min(u.fund.length, g.fund.length) >= .6)
    const plus = (k: Map<string, number>, o: string) => k.set(o, Math.max(k.get(o) ?? 0, g.fund.length))
    if (x) { plus(x.steder, g.sted); plus(x.emner, g.emne); x.fund = [...new Set([...x.fund, ...g.fund])] }
    else ud.push({ steder: new Map([[g.sted, g.fund.length]]), emner: new Map([[g.emne, g.fund.length]]), fund: g.fund })
  }
  const efter = (k: Map<string, number>) => [...k].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'da')).map(x => x[0]).slice(0, 5)
  return ud.map(u => ({ steder: efter(u.steder), emner: efter(u.emner), fund: u.fund.sort((a, b) => b - a), uafhaengige: uafhaengige(u.fund.map(id => m.get(id)!)).antal }))
}
/** Ligger alle opslag allerede i den samme sag, er der ikke noget at foreslå */
export function samledeISag(l: { sager: number[] }[]): boolean { return l.length > 0 && l[0].sager.some(s => l.every(f => f.sager.includes(s))) }

export type Tilstand = 'ny' | 'afvist' | 'samlet'
export interface Gammelt { id: number; fund: number[]; uafhaengige: number; tilstand: Tilstand }
export interface Afstemt { id: number | null; m: Moenster }
/** Sammenholder med tidligere forslag, så et afvist forslag ikke vender tilbage, før der er kommet markant mere til */
export function afstem(nye: Moenster[], gamle: Gammelt[], min: number): Afstemt[] {
  const brugt = new Set<number>()
  return nye.flatMap((m): Afstemt[] => {
    const g = gamle.filter(g => !brugt.has(g.id) && overlap(g.fund, m.fund) / Math.max(1, Math.min(g.fund.length, m.fund.length)) >= .5).sort((a, b) => overlap(b.fund, m.fund) - overlap(a.fund, m.fund))[0]
    if (!g) return [{ id: null, m }]
    brugt.add(g.id)
    const nyt = m.fund.filter(x => !g.fund.includes(x)).length
    if (!nyt || (g.tilstand === 'afvist' && m.uafhaengige < g.uafhaengige + min)) return []
    return [{ id: g.id, m: { ...m, fund: [...new Set([...m.fund, ...g.fund])].sort((a, b) => b - a) } }]
  })
}

export const tilMFund = (f: Fund): MFund => ({ id: f.id, platform: f.platform, afsenderId: f.afsenderHandle ? f.platform + f.afsenderHandle : null, navn: f.afsenderNavn, forum: f.forum, tekst: [f.overskrift, f.tekst].filter(Boolean).join('\n'), link: f.linkUrl, tid: f.offentliggjort ?? f.registreret, sager: f.sager.map(s => s.id) })

/** Ordet, som det står i opslagene: "lukning" og ikke "lukning*" */
export function visEmne(o: string, tekster: string[]): string {
  if (!o.endsWith('*')) return o.toLowerCase()
  const s = flad(o.slice(0, -1)).trim(), antal = new Map<string, number>()
  for (const t of tekster) for (const w of t.split(/[^\p{L}\p{N}]+/u)) if (w && flad(w).trim().startsWith(s)) antal.set(w.toLowerCase(), (antal.get(w.toLowerCase()) ?? 0) + 1)
  return [...antal].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0]?.[0] ?? o.slice(0, -1).toLowerCase()
}

/** Usædvanlig stigning: mindst fem afsendere på et døgn og tre gange så mange som normalt */
export const MAALEDAGE = 14
export interface Optaelling { ord: string; nu: number; foer: number; dage: number; tidligere: boolean }
export interface Stigning { ord: string; nu: number; normalt: number; slags: 'stigning' | 'igen' }
export function findStigninger(l: Optaelling[]): Stigning[] {
  return l.flatMap((x): Stigning[] => {
    if (x.dage < MAALEDAGE) return []
    const normalt = Math.round((x.foer / Math.min(28, x.dage)) * 10) / 10
    if (x.nu >= 5 && x.nu >= 3 * normalt) return [{ ord: x.ord, nu: x.nu, normalt, slags: 'stigning' }]
    if (x.nu >= 2 && !x.foer && x.tidligere) return [{ ord: x.ord, nu: x.nu, normalt, slags: 'igen' }]
    return []
  }).sort((a, b) => b.nu - a.nu).slice(0, 4)
}

/** Samme udvælgelse som SQL'en i src/worker/sager.ts. En test sammenligner de to */
export function lavGrupper(alle: Fund[], stedprofiler: Set<number>, g: Graenser, nu: number): Gruppe[] {
  const fra = new Date(nu - g.timer * 36e5).toISOString(), ud = new Map<string, Gruppe & { a: Set<string> }>()
  for (const f of alle) {
    if (f.slettet || f.status === 'irrelevant' || !(f.registreret > fra) || !((f.offentliggjort ?? f.registreret) > fra)) continue
    const steder = new Set(f.match.filter(m => stedprofiler.has(m.profil)).map(m => m.ord)), emner = new Set([...f.match.filter(m => !stedprofiler.has(m.profil)).map(m => m.ord), ...(f.forklaring ?? []).filter(x => x.slags === 'signal').flatMap(x => x.ord ?? [])])
    for (const sted of steder) for (const emne of emner) {
      const k = sted + '|' + emne, x = ud.get(k) ?? ud.set(k, { sted, emne, fund: [], a: new Set() }).get(k)!
      x.fund.push(f.id); x.a.add(f.afsenderHandle ?? f.afsenderNavn ?? f.forum ?? f.platform)
    }
  }
  return [...ud.values()].filter(x => x.a.size >= g.afsendere).map(({ a: _, ...x }) => x)
}
