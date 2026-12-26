import { ARKIVSTATUS, Brugerfejl, SIDELAENGDE, type Foer, type Fund, type Kilde, type KildeInd, type Note, type Person, type PersonInd, type Platform } from '../../faelles/typer'
import { passer, sorter } from '../../faelles/filter'
import { laesLink } from '../../faelles/link'
import { laesPlatform } from '../../faelles/platforme'
import { naesteDag } from '../../faelles/runde'
import { titel } from '../../faelles/tekst'
import { dag } from '../../faelles/tid'
import type { Lager } from './lager'
import { DEMOPERSONER, DEMOPLATFORME, DEMOPROFILER, lavDemo, lavDemokilder } from './demodata'

/** Demoen bor i sin egen IndexedDB og kender ikke til serveren. */
const NAVN = 'kilderadar-demo'
interface Data { fund: Fund[]; noter: (Note & { fund: number })[]; siden: string; navn: string; kilder: Kilde[]; personer: Person[]; platforme: Platform[]; gennemgange: { id: number; kilde: number; tid: string; resultat: 'gennemgaaet' | 'sprunget_over' }[] }

const loefte = <T>(r: IDBRequest<T>) => new Promise<T>((ok, nej) => { r.onsuccess = () => ok(r.result); r.onerror = () => nej(r.error) })
async function aabn(): Promise<IDBDatabase> {
  const r = indexedDB.open(NAVN, 1)
  r.onupgradeneeded = () => r.result.createObjectStore('d')
  return loefte(r)
}

export async function startDemo(): Promise<Lager> {
  let d: Data | undefined, db: IDBDatabase | null = null
  // Privat browsing kan spærre for IndexedDB. Så lever demoen kun, til fanen lukkes
  try { db = await aabn(); d = await loefte(db.transaction('d').objectStore('d').get('data')) } catch { db = null }
  const data: Data = d ?? { ...lavDemo(), navn: 'Robert' } as Data
  // En demo fra en tidligere udgave får det nye med
  data.kilder ??= lavDemokilder(); data.personer ??= structuredClone(DEMOPERSONER); data.platforme ??= structuredClone(DEMOPLATFORME)
  data.gennemgange ??= data.kilder.filter(k => k.sidst).map((k, i) => ({ id: i + 1, kilde: k.id, tid: k.sidst!, resultat: 'gennemgaaet' }))
  const gem = async () => { if (db) await loefte(db.transaction('d', 'readwrite').objectStore('d').put(data, 'data')) }
  await gem()
  if (db) db.onversionchange = () => db!.close()

  const noter = (id: number) => data.noter.filter(n => n.fund === id)
  const ud = (f: Fund): Fund => structuredClone({ ...f, antalNoter: noter(f.id).length })
  const et = (id: number) => { const f = data.fund.find(f => f.id === id); if (!f) throw new Brugerfejl('Fundet findes ikke længere.', 'findes_ikke', 404); return f }
  const foer = (f: Fund): Foer => ({ id: f.id, status: f.status, gemt: f.gemt, opfoelgning: f.opfoelgning })
  const tekst = (t: string) => { if (!t.trim()) throw new Brugerfejl('Noten er tom.'); return t.trim() }
  const egne = () => data.platforme.filter(p => p.egen)
  const nyId = (l: { id: number }[]) => Math.max(0, ...l.map(x => x.id)) + 1
  const kilde = (id: number) => { const k = data.kilder.find(k => k.id === id); if (!k) throw new Brugerfejl('Kilden findes ikke længere.', 'findes_ikke', 404); return k }
  const link = (u: string) => (u.startsWith('demo:') ? { url: u, platform: '' } : laesLink(u, egne()))
  const felter = (k: KildeInd) => {
    if (!k.navn.trim()) throw new Brugerfejl('Kilden mangler et navn.')
    const p = data.platforme.find(p => p.typer.some(t => t.id === k.typeId)); if (!p) throw new Brugerfejl('Vælg en kildetype.')
    return { navn: k.navn.trim(), url: link(k.url).url, typeId: k.typeId, platform: p.id, type: p.typer.find(t => t.id === k.typeId)!.navn, omraade: k.omraade?.trim() || null, kategori: k.kategori?.trim() || null, prioritet: k.prioritet ?? 2, hyppighed: k.hyppighed ?? 1, medlemmer: k.medlemmer ?? null, noter: k.noter?.trim() || null, aktiv: k.aktiv !== false }
  }
  const personFelter = (p: PersonInd) => { if (!p.navn.trim()) throw new Brugerfejl('Personen mangler et navn.'); return { navn: p.navn.trim(), rolle: p.rolle?.trim() || null, parti: p.parti?.trim() || null, kommune: p.kommune?.trim() || null } }
  const profiler = (l: string[] = [], foer: Person['profiler'] = []) => l.map(u => { const x = link(u), f = foer.find(p => p.url === x.url); return f ?? { id: 0, ...x, paaRunden: false } }).filter((x, i, a) => a.findIndex(y => y.url === x.url) === i)
  const nummer = () => { let n = Math.max(0, ...data.personer.flatMap(p => p.profiler.map(x => x.id))); for (const p of data.personer) for (const x of p.profiler) if (!x.id) x.id = ++n }
  const aktive = () => data.fund.filter(f => !ARKIVSTATUS.includes(f.status))

  const lager: Lager = {
    demo: true,
    async besoeg() {},
    async overblik() {
      const a = aktive(), doegn = new Date(Date.now() - 864e5).toISOString()
      return {
        nye: a.filter(f => !f.manuel && f.registreret > data.siden).length, doegn: a.filter(f => f.registreret > doegn).length,
        gemte: data.fund.filter(f => f.gemt).length, opfoelgning: data.fund.filter(f => f.status === 'opfoelgning').length,
        platforme: [...new Set(data.fund.filter(f => !f.manuel).map(f => f.platform))], harManuel: data.fund.some(f => f.manuel),
        harAktivitet: data.fund.some(f => f.hoejAktivitet), harRelevans: data.fund.some(f => (f.score ?? 0) >= 60),
        profiler: DEMOPROFILER.map(p => ({ ...p, ulaeste: data.fund.filter(f => f.status === 'ulaest' && f.match.some(m => m.profil === p.id)).length })),
        kommende: a.filter(f => f.opfoelgning).sort((x, y) => (x.opfoelgning! < y.opfoelgning! ? -1 : 1)).slice(0, 5).map(f => ({ id: f.id, titel: titel(f), dato: f.opfoelgning! })),
      }
    },
    async fund(s) {
      const dato = s.visning === 'opfoelgning', nu = new Date()
      const alle = data.fund.filter(f => passer(f, noter(f.id), s, data.siden, nu)).sort((a, b) => sorter(a, b, dato))
      const start = s.fra ? alle.findIndex(f => `${f.registreret}|${f.id}` === s.fra) + 1 : 0
      const fund = alle.slice(start, start + SIDELAENGDE).map(ud), sidst = fund.at(-1)
      return { fund, naeste: alle.length > start + SIDELAENGDE && sidst ? `${sidst.registreret}|${sidst.id}` : null }
    },
    async et(id) { return { fund: ud(et(id)), noter: structuredClone(noter(id)).reverse() } },
    async aendr(ider, a) {
      const r = ider.map(et).map(f => { const v = foer(f); Object.assign(f, a); return v })
      await gem(); return r
    },
    async gendan(l) { for (const { id, ...v } of l) Object.assign(et(id), v); await gem() },
    async alleLaest(s) {
      const nu = new Date(), i = data.fund.filter(f => f.status === 'ulaest' && passer(f, noter(f.id), s, data.siden, nu)).map(f => f.id)
      return i.length ? lager.aendr(i, { status: 'laest' }) : []
    },
    async tilfoej(n) {
      const { url, platform } = laesLink(n.url, egne()), dub = data.fund.find(f => f.url === url)
      if (dub) throw new Brugerfejl('Du har allerede gemt det opslag.', 'findes', 409, { id: dub.id })
      const id = Math.max(0, ...data.fund.map(f => f.id)) + 1, nul = { traadUrl: null, afsenderHandle: null, afsenderUrl: null, svar: null, reaktioner: null, delinger: null, slettet: null, score: null, forklaring: null, opfoelgning: null }
      data.fund.push({ ...nul, id, platform, url, afsenderNavn: n.afsender?.trim() || null, forum: n.forum?.trim() || null, overskrift: n.overskrift?.trim() || null, tekst: n.tekst?.trim() || null,
        offentliggjort: n.offentliggjort ? new Date(n.offentliggjort).toISOString() : null, registreret: new Date().toISOString(), manuel: true, hoejAktivitet: false, status: 'laest', gemt: false, antalNoter: 0, tags: [], match: [] })
      await gem(); return id
    },
    async nyNote(fund, t) {
      et(fund); const nu = new Date().toISOString(), n = { id: Math.max(0, ...data.noter.map(n => n.id)) + 1, fund, tekst: tekst(t), oprettet: nu, aendret: nu }
      data.noter.push(n); await gem(); return { ...n }
    },
    async retNote(id, t) {
      const n = data.noter.find(n => n.id === id); if (!n) throw new Brugerfejl('Noten findes ikke længere.', 'findes_ikke', 404)
      n.tekst = tekst(t); n.aendret = new Date().toISOString(); await gem(); return { ...n }
    },
    async sletNote(id) { data.noter = data.noter.filter(n => n.id !== id); await gem() },
    async tags(id, t) { const f = et(id); f.tags = [...new Set(t.map(x => x.trim()).filter(Boolean))]; await gem(); return [...f.tags] },
    async kilder() {
      const i = dag(new Date())
      return structuredClone({ platforme: data.platforme, kilder: data.kilder.map((k): Kilde => {
        const g = data.gennemgange.filter(g => g.kilde === k.id), idag = g.filter(x => dag(new Date(x.tid)) === i).sort((a, b) => b.id - a.id)[0]
        return { ...k, sidst: g.filter(x => x.resultat === 'gennemgaaet').map(x => x.tid).sort().at(-1) ?? null, idag: idag?.resultat ?? null }
      }).sort((a, b) => a.navn.localeCompare(b.navn, 'da')) })
    },
    async nyeKilder(l) {
      const klar = l.map(k => ({ ...felter(k), personProfilId: k.personProfilId ?? null })); let n = 0
      for (const k of klar) if (!data.kilder.some(x => x.url === k.url)) { data.kilder.push({ ...k, id: nyId(data.kilder), naeste: dag(new Date()), sidst: null, idag: null }); n++ }
      await gem(); return { oprettet: n, fandtes: l.length - n }
    },
    async retKilde(id, k) {
      const f = kilde(id), v = felter(k); if (data.kilder.some(x => x.id !== id && x.url === v.url)) throw new Brugerfejl('Kilden ligger allerede på din liste.', 'findes', 409)
      const s = data.gennemgange.filter(g => g.kilde === id && g.resultat === 'gennemgaaet').map(g => g.tid).sort().at(-1)
      if (v.hyppighed !== f.hyppighed) f.naeste = s ? naesteDag(dag(new Date(s)), v.hyppighed) : dag(new Date())
      Object.assign(f, v); await gem()
    },
    async sletKilde(id) { data.kilder = data.kilder.filter(k => k.id !== id); data.gennemgange = data.gennemgange.filter(g => g.kilde !== id); await gem() },
    async gennemgaa(id, resultat) {
      const k = kilde(id), foer = k.naeste, i = dag(new Date()), g = { id: nyId(data.gennemgange), kilde: id, tid: new Date().toISOString(), resultat }
      k.naeste = naesteDag(i, resultat === 'gennemgaaet' ? k.hyppighed : 1); data.gennemgange.push(g); await gem(); return { id: g.id, foer }
    },
    async fortrydGennemgang(id, foer) { const g = data.gennemgange.find(g => g.id === id); if (g) { kilde(g.kilde).naeste = foer; data.gennemgange = data.gennemgange.filter(x => x !== g); await gem() } },
    async nyPlatform(p) {
      const v = laesPlatform(p), id = 'e' + Date.now().toString(36), n = nyId(data.platforme.flatMap(p => p.typer))
      data.platforme.splice(-1, 0, { id, ...v, egen: true, typer: ['Side', 'Gruppe', 'Profil', 'Søgning'].map((navn, i) => ({ id: n + i, navn })) }); await gem(); return id
    },
    async retPlatform(id, p) { const v = laesPlatform(p), x = data.platforme.find(x => x.id === id); if (x) Object.assign(x, x.egen ? v : { soegeskabelon: v.soegeskabelon }); await gem() },
    async sletPlatform(id) {
      if (data.kilder.some(k => k.platform === id) || data.fund.some(f => f.platform === id) || data.personer.some(p => p.profiler.some(x => x.platform === id))) throw new Brugerfejl('Platformen bruges af kilder, personer eller fund. Slet eller flyt dem først.', 'i_brug', 409)
      data.platforme = data.platforme.filter(p => p.id !== id || !p.egen); await gem()
    },
    async personer() { return structuredClone(data.personer.map(p => ({ ...p, profiler: p.profiler.map(x => ({ ...x, paaRunden: data.kilder.some(k => k.url === x.url) })) }))).sort((a, b) => a.navn.localeCompare(b.navn, 'da')) },
    async nyePersoner(l) {
      const klar = l.map(p => ({ ...personFelter(p), profiler: profiler(p.profiler) })), ider: number[] = []
      for (const p of klar) { const id = nyId(data.personer); ider.push(id); data.personer.push({ id, ...p }) }
      nummer(); await gem(); return ider
    },
    async retPerson(id, p) { const x = data.personer.find(x => x.id === id); if (!x) throw new Brugerfejl('Personen findes ikke længere.', 'findes_ikke', 404); Object.assign(x, personFelter(p), { profiler: profiler(p.profiler, x.profiler) }); nummer(); await gem() },
    async sletPerson(id) { data.personer = data.personer.filter(p => p.id !== id); await gem() },
    async indstillinger() { return { navn: data.navn } },
    async gemIndstillinger(i) { if (!i.navn.trim()) throw new Brugerfejl('Skriv et navn.'); data.navn = i.navn.trim(); await gem(); return { navn: data.navn } },
  }
  return lager
}

export const sletDemo = () => new Promise<void>((ok, nej) => {
  try { const r = indexedDB.deleteDatabase(NAVN); r.onsuccess = () => ok(); r.onerror = () => nej(r.error); r.onblocked = () => ok() } catch { ok() }
})
