import type { Grund, Ord, OrdMatch, Personregel, Regelsaet, Vaegte } from './typer'
import { normaliser } from './tekst'

/** Teksten som normaliserede ord med ét mellemrum imellem. Så kan alt slås op uden regulære udtryk pr. søgeord */
export const flad = (t: string) => ' ' + normaliser(t).split(/[^a-z0-9]+/).filter(Boolean).join(' ') + ' '

interface KOrd { vis: string; n: string; /** Færdige søgestrenge til fraser */ a: string; b: string; /** Første ord i en frase */ frase: string | null; stamme: boolean; u: string[]; flertydigt: boolean }
const kOrd = (o: Ord, n = flad(o.ord).trim()): KOrd => ({ vis: visOrd(o), n, a: ` ${n} `, b: ` ${n}s `, frase: n.includes(' ') ? n.slice(0, n.indexOf(' ')) : null, stamme: o.match === 'starter_med', u: (o.undtagelser ?? []).map(x => flad(x).trim()).filter(Boolean), flertydigt: !!o.flertydigt })

/** "lukning*" er en stamme, flere ord er en frase, resten er hele ord */
export function laesOrd(raa: string): { ord: string; match: OrdMatch } | null {
  const t = raa.trim().replace(/^["“”]+|["“”]+$/g, '').replace(/\s+/g, ' ').slice(0, 80), stamme = t.endsWith('*'), ord = t.replace(/\*+$/, '').trim()
  if (!flad(ord).trim()) return null
  return { ord, match: stamme ? 'starter_med' : ord.includes(' ') ? 'frase' : 'helt_ord' }
}
export const visOrd = (o: { ord: string; match: OrdMatch }) => (o.match === 'starter_med' ? o.ord + '*' : o.ord)

/** Opslagstekst gjort klar til mange opslag: ordene som mængde og den flade tekst til stammer og fraser */
interface Tekst { s: string; ord: Set<string> }
const laesTekst = (t: string): Tekst => { const s = flad(t); return { s, ord: new Set(s.split(' ')) } }

function har(f: Tekst, o: KOrd): boolean {
  if (!o.n) return false
  // Ejefald tæller med: "Næstveds" rammer "Næstved"
  if (!o.stamme) return o.frase ? f.ord.has(o.frase) && (f.s.includes(o.a) || f.s.includes(o.b)) : f.ord.has(o.n) || f.ord.has(o.n + 's')
  for (let i = f.s.indexOf(o.n); i >= 0; i = f.s.indexOf(o.n, i + 1)) {
    if (f.s[i - 1] !== ' ') continue
    if (!o.u.length) return true
    const ord = f.s.slice(i, f.s.indexOf(' ', i + o.n.length))
    if (!o.u.some(u => ord.startsWith(u))) return true
  }
  return false
}
const alle = (f: Tekst, l: KOrd[]) => l.filter(o => har(f, o))

export interface Klar {
  profiler: { id: number; erSted: boolean; stederFra: number[]; sprog: string; ord: Record<Ord['rolle'], KOrd[]> }[]
  personer: { id: number; navn: string; former: KOrd[]; stoette: KOrd[]; flertydigt: boolean }[]
  signal: KOrd[]; institution: KOrd[]; vaegte: Vaegte; normalSvar: number | null
}
const PERSONSTOETTE = ['kommun*', 'byråd*', 'borgmester*', 'udvalg*', 'politiker*'].map(o => kOrd({ ...laesOrd(o)!, rolle: 'stoette' }))
export function goerKlar(r: Regelsaet): Klar {
  return {
    profiler: r.profiler.filter(p => p.aktiv).map(p => {
      const ord: Record<Ord['rolle'], KOrd[]> = { mindst_et: [], ogsaa: [], stoette: [], ikke: [] }
      for (const o of p.ord) ord[o.rolle].push(kOrd(o))
      return { id: p.id, erSted: p.erSted, stederFra: p.stederFra, sprog: p.sprog, ord }
    }),
    personer: r.personer.filter(p => p.aktiv).map(p => ({
      id: p.id, navn: p.navn, flertydigt: p.flertydigt, former: [p.navn, ...p.navneformer].map(n => kOrd({ ord: n, match: 'frase', rolle: 'mindst_et' })),
      stoette: [...PERSONSTOETTE, ...[p.kommune, p.parti].filter((x): x is string => !!x).map(x => kOrd({ ord: x, match: 'frase', rolle: 'stoette' }))],
    })),
    signal: r.signal.map(o => kOrd(o)), institution: r.institution.map(o => kOrd(o)), vaegte: r.vaegte, normalSvar: r.normalSvar,
  }
}

export interface Vurderes { tekst: string; tid: string | null; svar: number | null; reaktioner: number | null; delinger: number | null; manuel: boolean; sprog?: string[] | null; forfatter?: number | null }
export interface Vurdering { match: { profil: number; ord: string }[]; personer: number[]; score: number | null; forklaring: Grund[]; hoejAktivitet: boolean }

interface Sted { o: KOrd; stoette: KOrd | null }
const ANDRE_SPROG = (l: string[]) => l.length > 0 && !l.some(s => /^(da|en|no|nb|nn)\b/i.test(s))
/** Aktivitet er først "høj", når der er data nok til at kende det normale */
export const erHoej = (svar: number | null, normal: number | null) => svar !== null && normal !== null && svar >= Math.max(10, normal * 4)

export function vurder(k: Klar, o: Vurderes, nu: Date): Vurdering {
  const f = laesTekst(o.tekst), signal = alle(f, k.signal), andet = !!o.sprog && ANDRE_SPROG(o.sprog)
  const steder = new Map<number, Sted[]>()
  const ramt = new Map<number, KOrd[]>()
  for (const p of k.profiler) ramt.set(p.id, alle(f, p.ord.mindst_et))
  const alleSteder = k.profiler.filter(p => p.erSted).flatMap(p => ramt.get(p.id)!)
  const godkend = (p: Klar['profiler'][number], emne: KOrd | null) => {
    const t = ramt.get(p.id)!, st = alle(f, p.ord.stoette)
    return t.flatMap((x): Sted[] => {
      if (!x.flertydigt) return [{ o: x, stoette: null }]
      const s = st[0] ?? signal[0] ?? emne ?? alleSteder.find(y => y.n !== x.n && !y.n.startsWith(x.n) && !x.n.startsWith(y.n))
      return s ? [{ o: x, stoette: s }] : []
    })
  }
  const sete = new Set<string>(), match: Vurdering['match'] = [], emner = new Map<string, KOrd>()
  const tilfoej = (id: number, l: KOrd[]) => { for (const x of l) { const n = id + '|' + x.n; if (!sete.has(n)) { sete.add(n); match.push({ profil: id, ord: x.vis }) } } }
  for (const p of k.profiler) {
    if (andet && p.sprog === 'da') continue
    if (alle(f, p.ord.ikke).length) continue
    const g = godkend(p, null)
    if (!g.length) continue
    const og = alle(f, p.ord.ogsaa)
    if (p.ord.ogsaa.length && !og.length) continue
    let fra: Sted[] = []
    if (p.stederFra.length) {
      fra = k.profiler.filter(x => p.stederFra.includes(x.id) && !alle(f, x.ord.ikke).length).flatMap(x => godkend(x, g[0].o))
      if (!fra.length) continue
    }
    tilfoej(p.id, [...g.map(x => x.o), ...og])
    if (p.erSted) steder.set(p.id, g)
    else { if (fra.length) steder.set(-p.id, fra); for (const x of [...g.map(x => x.o), ...og]) emner.set(x.n, x) }
  }
  const personer = k.personer.filter(p => p.id === o.forfatter || (alle(f, p.former).length && (!p.flertydigt || alle(f, p.stoette).length || alleSteder.length)))
  const hoejAktivitet = !o.manuel && erHoej(o.svar, k.normalSvar)

  // Score
  if (!f.s.trim()) return { match, personer: personer.map(p => p.id), score: null, forklaring: [], hoejAktivitet }
  const v = k.vaegte, sum = v.sted + v.signal + v.person + v.aktivitet + v.ord + v.alder - (o.manuel ? v.aktivitet : 0), skala = sum > 0 ? 100 / sum : 0
  // Vis ordet, som det står i opslaget: "ulykken" og ikke "ulykke*"
  const ord = o.tekst.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const vist = (x: KOrd) => (x.stamme ? ord.find(w => har(laesTekst(w), x))?.toLowerCase() : undefined) ?? x.vis
  const visAlle = (l: KOrd[]) => [...new Set(l.map(vist))].join(', ')
  const ud: Grund[] = [], giv = (slags: Grund['slags'], tekst: string, point: number, ord?: string[]) => { const p = Math.round(point * skala); if (p > 0) ud.push({ tekst, point: p, slags, ...(ord ? { ord } : {}) }) }
  const st = [...steder.values()].flat().filter((x, i, a) => a.findIndex(y => y.o.n === x.o.n) === i)
  if (st.length) giv('sted', `${st.length > 1 ? 'Steder' : 'Sted'}: ${st.map(x => x.o.vis + (x.stoette ? ` (sammen med ${vist(x.stoette)})` : '')).join(', ')}`, v.sted)
  if (signal.length) giv('signal', `Signalord: ${visAlle(signal)}`, v.signal, signal.map(x => x.vis))
  const inst = alle(f, k.institution)
  if (personer.length || inst.length) giv('andet', [personer.length ? `Person: ${personer.map(p => p.navn).join(', ')}` : '', inst.length ? `Institution: ${visAlle(inst)}` : ''].filter(Boolean).join('. '), v.person, [...personer.flatMap(p => p.former.map(x => x.vis)), ...inst.map(x => x.vis)])
  if (!o.manuel) {
    const tal = (o.svar ?? 0) * 2 + (o.delinger ?? 0) * 2 + (o.reaktioner ?? 0)
    giv('aktivitet', `Aktivitet: ${o.svar ?? 0} svar, ${o.delinger ?? 0} ${o.delinger === 1 ? 'deling' : 'delinger'} og ${o.reaktioner ?? 0} synes godt om`, v.aktivitet * Math.min(1, Math.log2(1 + tal) / Math.log2(101)))
  }
  const sn = new Set(signal.map(x => x.n)), e = [...emner].filter(([n]) => !sn.has(n)).map(x => x[1])
  if (e.length) giv('andet', `Emne: ${visAlle(e)}`, v.ord * Math.min(1, e.length / 2))
  const timer = o.tid ? (+nu - Date.parse(o.tid)) / 36e5 : NaN
  if (timer < 6) giv('andet', 'Under 6 timer gammelt', v.alder); else if (timer < 24) giv('andet', 'Under et døgn gammelt', v.alder * .8); else if (timer < 48) giv('andet', 'Under to døgn gammelt', v.alder * .4)
  // Afrunding må ikke give over 100
  const over = ud.reduce((s, g) => s + g.point, 0) - 100
  if (over > 0) ud[0].point -= over
  return { match, personer: personer.map(p => p.id), score: ud.reduce((s, g) => s + g.point, 0), forklaring: ud, hoejAktivitet }
}

/** Alt, der skal søges efter på Bluesky. Ens ord søges kun én gang, og en profil med steder fra andre profiler lægger intet til */
/** Ingen søgning gentages automatisk oftere end dette */
export const MINDST_MINUTTER = 60
export const INTERVALLER = [60, 180, 360, 720]
export function soegeplan(r: Regelsaet): { ord: string; minutter: number }[] {
  const ud = new Map<string, { ord: string; minutter: number }>()
  const laeg = (ord: string, oensket: number) => { const minutter = Math.max(MINDST_MINUTTER, oensket), k = ord.toLowerCase(), f = ud.get(k); if (!f) ud.set(k, { ord, minutter }); else f.minutter = Math.min(f.minutter, minutter) }
  const p = r.profiler.filter(p => p.aktiv), aktive = new Set(p.map(x => x.id))
  const brug = (l: Ord[], min: number) => l.forEach(o => laeg(o.ord, min))
  for (const x of p) if (!x.ord.some(o => o.rolle === 'ogsaa') && !x.stederFra.some(s => aktive.has(s))) brug(x.ord.filter(o => o.rolle === 'mindst_et'), x.interval)
  for (const x of p) {
    const m = x.ord.filter(o => o.rolle === 'mindst_et'), og = x.ord.filter(o => o.rolle === 'ogsaa'), steder = p.filter(y => x.stederFra.includes(y.id)).flatMap(y => y.ord.filter(o => o.rolle === 'mindst_et'))
    if (!m.length || (!og.length && !steder.length)) continue
    // Søg på den gruppe, der koster færrest nye søgninger
    const nye = (l: Ord[]) => l.filter(o => !ud.has(o.ord.toLowerCase())).length
    brug([m, og, steder].filter(l => l.length).sort((a, b) => nye(a) - nye(b) || a.length - b.length)[0], x.interval)
  }
  for (const x of r.personer) if (x.aktiv) for (const n of [x.navn, ...x.navneformer]) laeg(n, 60)
  return [...ud.values()]
}
export const PR_MINUT = 3
/** Hvor lang tid der reelt går mellem to søgninger på det samme ord */
export function rundetid(opgaver: { minutter: number }[]): number {
  if (!opgaver.length) return 0
  const pres = opgaver.reduce((s, o) => s + 1 / o.minutter, 0) / PR_MINUT
  return Math.ceil(Math.min(...opgaver.map(o => o.minutter)) * Math.max(1, pres) - 1e-6)
}
export type { Personregel }
