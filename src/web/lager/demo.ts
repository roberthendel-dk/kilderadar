import { ARKIVSTATUS, Brugerfejl, SIDELAENGDE, type Foer, type Fund, type Note } from '../../faelles/typer'
import { passer, sorter } from '../../faelles/filter'
import { laesLink } from '../../faelles/link'
import { titel } from '../../faelles/tekst'
import type { Lager } from './lager'
import { DEMOPROFILER, lavDemo } from './demodata'

/** Demoen bor i sin egen IndexedDB og kender ikke til serveren. */
const NAVN = 'kilderadar-demo'
interface Data { fund: Fund[]; noter: (Note & { fund: number })[]; siden: string; navn: string }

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
  const data: Data = d ?? { ...lavDemo(), navn: 'Robert' }
  const gem = async () => { if (db) await loefte(db.transaction('d', 'readwrite').objectStore('d').put(data, 'data')) }
  if (!d) await gem()
  if (db) db.onversionchange = () => db!.close()

  const noter = (id: number) => data.noter.filter(n => n.fund === id)
  const ud = (f: Fund): Fund => structuredClone({ ...f, antalNoter: noter(f.id).length })
  const et = (id: number) => { const f = data.fund.find(f => f.id === id); if (!f) throw new Brugerfejl('Fundet findes ikke længere.', 'findes_ikke', 404); return f }
  const foer = (f: Fund): Foer => ({ id: f.id, status: f.status, gemt: f.gemt, opfoelgning: f.opfoelgning })
  const tekst = (t: string) => { if (!t.trim()) throw new Brugerfejl('Noten er tom.'); return t.trim() }
  const aktive = () => data.fund.filter(f => !ARKIVSTATUS.includes(f.status))

  const lager: Lager = {
    demo: true,
    async besoeg() {},
    async overblik() {
      const a = aktive(), doegn = new Date(Date.now() - 864e5).toISOString()
      return {
        nye: a.filter(f => f.registreret > data.siden).length, doegn: a.filter(f => f.registreret > doegn).length,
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
      const { url, platform } = laesLink(n.url), dub = data.fund.find(f => f.url === url)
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
    async indstillinger() { return { navn: data.navn } },
    async gemIndstillinger(i) { if (!i.navn.trim()) throw new Brugerfejl('Skriv et navn.'); data.navn = i.navn.trim(); await gem(); return { navn: data.navn } },
  }
  return lager
}

export const sletDemo = () => new Promise<void>((ok, nej) => {
  try { const r = indexedDB.deleteDatabase(NAVN); r.onsuccess = () => ok(); r.onerror = () => nej(r.error); r.onblocked = () => ok() } catch { ok() }
})
