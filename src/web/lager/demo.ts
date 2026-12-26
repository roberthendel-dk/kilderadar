import { type Ejer, type Kontakt, type Sag, type Scanplan, ARKIVSTATUS, Brugerfejl, SIDELAENGDE, type Foer, type Fund, type Kilde, type KildeInd, type Note, type Logpost, type Ord, type Person, type PersonInd, type Platform, type ProfilFuld, type Regelsaet, type Relevans } from '../../faelles/typer'
import { afstem, erBredt, findMoenstre, lavGrupper, samledeISag, STANDARDGRAENSER, tilMFund, type Graenser, type Tilstand } from '../../faelles/moenstre'
import { lavForslag, optaelStatistik } from '../../faelles/sager'
import { passer, sorter } from '../../faelles/filter'
import { laesLink } from '../../faelles/link'
import { laesPlatform } from '../../faelles/platforme'
import { laesOrd, rundetid, soegeplan, visOrd } from '../../faelles/regler'
import { STANDARDINSTITUTION, STANDARDPROFILER, STANDARDSIGNAL, STANDARDVAEGTE } from '../../faelles/standard'
import { naesteDag } from '../../faelles/runde'
import { titel } from '../../faelles/tekst'
import { dag } from '../../faelles/tid'
import type { Lager } from './lager'
import { DEMOPERSONER, DEMOPLATFORME, demoReserve, lavDemo, lavDemokilder, lavDemosager, vurderDemo, type Demosag } from './demodata'

/** Demoen bor i sin egen IndexedDB og kender ikke til serveren. */
const NAVN = 'kilderadar-demo'
interface Data { fund: Fund[]; noter: (Note & { fund: number })[]; siden: string; navn: string; kilder: Kilde[]; personer: Person[]; platforme: Platform[]; gennemgange: { id: number; kilde: number; tid: string; resultat: 'gennemgaaet' | 'sprunget_over' }[]
  profiler: ProfilFuld[]; relevans: Relevans; log: Logpost[]; scan: { seneste: string; pause: boolean; plan?: Scanplan; reserve: number; tilbage: number; start: number }; ignorerede: { id: number; navn: string }[]; oprydning: { irrelevant: number; laest: number }
  sager: Demosag[]; sagsnoter: (Note & { sag: number })[]; kontakter: (Kontakt & { fund?: number; sag?: number })[]; forslag: { id: number; steder: string[]; emner: string[]; ider: number[]; uafhaengige: number; tilstand: Tilstand }[]; graenser: Graenser }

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
  const frisk = !data.sager
  if (frisk) {
    // Fund fra en ældre demo mangler de nye felter. Begynd forfra med dem, men behold resten
    Object.assign(data, lavDemo(), { personer: structuredClone(DEMOPERSONER), profiler: structuredClone(STANDARDPROFILER), relevans: { vaegte: STANDARDVAEGTE, signal: STANDARDSIGNAL, institution: STANDARDINSTITUTION }, ignorerede: [], oprydning: { irrelevant: 30, laest: 90 }, log: [{ id: 1, tid: new Date(Date.now() - 9e5).toISOString(), resultat: 'ok', soegninger: 24, nye: 1, fejl: null }], scan: { seneste: new Date(Date.now() - 9e5).toISOString(), pause: false, reserve: 0, tilbage: 0, start: 0 } })
    Object.assign(data, lavDemosager(data.fund), { forslag: [], graenser: STANDARDGRAENSER })
  }
  data.gennemgange ??= data.kilder.filter(k => k.sidst).map((k, i) => ({ id: i + 1, kilde: k.id, tid: k.sidst!, resultat: 'gennemgaaet' }))
  const gem = async () => { if (db) await loefte(db.transaction('d', 'readwrite').objectStore('d').put(data, 'data')) }
  await gem()
  if (db) db.onversionchange = () => db!.close()

  const noter = (id: number) => data.noter.filter(n => n.fund === id)
  const ud = (f: Fund): Fund => structuredClone({ ...f, antalNoter: noter(f.id).length, sager: data.sager.filter(s => s.fund.includes(f.id)).map(s => ({ id: s.id, titel: s.titel })) })
  const et = (id: number) => { const f = data.fund.find(f => f.id === id); if (!f) throw new Brugerfejl('Fundet findes ikke længere.', 'findes_ikke', 404); return f }
  const foer = (f: Fund): Foer => ({ id: f.id, status: f.status, gemt: f.gemt, opfoelgning: f.opfoelgning })
  const tekst = (t: string) => { if (!t.trim()) throw new Brugerfejl('Noten er tom.'); return t.trim() }
  const regler = (): Regelsaet => ({ profiler: data.profiler, personer: data.personer, ...data.relevans, normalSvar: 2 })
  const omregnAlle = () => { const x = regler(); data.fund = data.fund.map(f => vurderDemo(f, x)) }
  const ordliste = (l: Ord[]) => l.map(o => { const x = laesOrd(o.ord + (o.match === 'starter_med' ? '*' : '')); if (!x) throw new Brugerfejl(`"${o.ord}" kan ikke bruges som søgeord.`); return { ...o, ...x } })
  const opgaver = () => [...soegeplan(regler()), ...data.personer.flatMap(p => p.profiler.filter(x => x.foelg !== 'nej')).map(() => '')]
  const egne = () => data.platforme.filter(p => p.egen)
  const nyId = (l: { id: number }[]) => Math.max(0, ...l.map(x => x.id)) + 1
  const kilde = (id: number) => { const k = data.kilder.find(k => k.id === id); if (!k) throw new Brugerfejl('Kilden findes ikke længere.', 'findes_ikke', 404); return k }
  const link = (u: string) => (u.startsWith('demo:') ? { url: u, platform: '' } : laesLink(u, egne()))
  const felter = (k: KildeInd) => {
    if (!k.navn.trim()) throw new Brugerfejl('Kilden mangler et navn.')
    const p = data.platforme.find(p => p.typer.some(t => t.id === k.typeId)); if (!p) throw new Brugerfejl('Vælg en kildetype.')
    return { navn: k.navn.trim(), url: link(k.url).url, typeId: k.typeId, platform: p.id, type: p.typer.find(t => t.id === k.typeId)!.navn, omraade: k.omraade?.trim() || null, kategori: k.kategori?.trim() || null, prioritet: k.prioritet ?? 2, hyppighed: k.hyppighed ?? 1, medlemmer: k.medlemmer ?? null, noter: k.noter?.trim() || null, aktiv: k.aktiv !== false }
  }
  const personFelter = (p: PersonInd) => { if (!p.navn.trim()) throw new Brugerfejl('Personen mangler et navn.'); return { navn: p.navn.trim(), rolle: p.rolle?.trim() || null, parti: p.parti?.trim() || null, kommune: p.kommune?.trim() || null, navneformer: p.navneformer ?? [], flertydigt: !!p.flertydigt, aktiv: p.aktiv !== false } }
  const profiler = (l: string[] = [], foer: Person['profiler'] = [], foelg: PersonInd['foelg'] = {}) => l.map(u => { const x = link(u), f = foer.find(p => p.url === x.url); return { ...(f ?? { id: 0, ...x, paaRunden: false, foelg: 'nej' as const }), ...(foelg[u] ? { foelg: foelg[u] } : {}) } }).filter((x, i, a) => a.findIndex(y => y.url === x.url) === i)
  const nummer = () => { let n = Math.max(0, ...data.personer.flatMap(p => p.profiler.map(x => x.id))); for (const p of data.personer) for (const x of p.profiler) if (!x.id) x.id = ++n }
  const aktive = () => data.fund.filter(f => !ARKIVSTATUS.includes(f.status))

  function moenstre() {
    const alle = data.fund.map(ud), g = data.graenser, inst = data.relevans.institution.map(visOrd)
    const gr = lavGrupper(alle, new Set(data.profiler.filter(p => p.erSted).map(p => p.id)), g, Date.now()).filter(x => !erBredt(x.emne, inst)), mf = alle.map(tilMFund), m = new Map(mf.map(f => [f.id, f]))
    const l = findMoenstre(gr, mf, g.afsendere).filter(x => !samledeISag(x.fund.map(id => m.get(id)!)))
    for (const { id, m: x } of afstem(l, data.forslag.map(f => ({ ...f, fund: f.ider })), g.afsendere)) {
      const n = { id: id ?? nyId(data.forslag), steder: x.steder, emner: x.emner, ider: x.fund, uafhaengige: x.uafhaengige, tilstand: 'ny' as const }
      data.forslag = [...data.forslag.filter(f => f.id !== n.id), n]
    }
  }
  const visForslag = () => lavForslag(data.forslag.filter(f => f.tilstand === 'ny'), data.fund.map(ud), data.graenser.afsendere).forslag
  const sag = (id: number) => { const s = data.sager.find(s => s.id === id); if (!s) throw new Brugerfejl('Sagen findes ikke længere.', 'findes_ikke', 404); return s }
  const tilSag = ({ fund, ...s }: Demosag): Sag => ({ ...s, antalFund: fund.length, antalNoter: data.sagsnoter.filter(n => n.sag === s.id).length, platforme: [...new Set(data.fund.filter(f => fund.includes(f.id)).map(f => f.platform))] })
  const ejer = (e: Ejer) => ('sag' in e ? sag(e.sag) : et(e.fund))
  const kontakt = (k: { navn: string; rolle?: string | null; telefon?: string | null; mail?: string | null }) => { if (!k.navn?.trim()) throw new Brugerfejl('Kontakten mangler et navn.'); return { navn: k.navn.trim(), rolle: k.rolle?.trim() || null, telefon: k.telefon?.trim() || null, mail: k.mail?.trim() || null } }
  const kontakter = (e: { fund?: number; sag?: number }) => data.kontakter.filter(k => (e.sag ? k.sag === e.sag : k.fund === e.fund)).map(({ id, navn, rolle, telefon, mail }) => ({ id, navn, rolle, telefon, mail }))

  if (frisk) { moenstre(); await gem() }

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
        profiler: data.profiler.filter(p => p.aktiv).map(p => ({ id: p.id, navn: p.navn, farve: p.farve, ulaeste: data.fund.filter(f => f.status === 'ulaest' && f.match.some(m => m.profil === p.id)).length })),
        emner: [...data.fund.filter(f => f.registreret > doegn).flatMap(f => [...new Set(f.match.map(m => m.ord))]).reduce((m, o) => m.set(o, (m.get(o) ?? 0) + 1), new Map<string, number>())].map(([ord, antal]) => ({ ord, antal })).sort((x, y) => y.antal - x.antal || x.ord.localeCompare(y.ord, 'da')).slice(0, 6),
        scan: { satOp: true, seneste: data.scan.seneste, fejl: null, paaPause: data.scan.pause },
        kommende: [...a.filter(f => f.opfoelgning).map(f => ({ id: f.id, titel: titel(f), dato: f.opfoelgning! })), ...data.sager.filter(s => s.opfoelgning && !ARKIVSTATUS.includes(s.status)).map(s => ({ id: s.id, titel: s.titel, dato: s.opfoelgning!, sag: true }))].sort((x, y) => (x.dato < y.dato ? -1 : 1)).slice(0, 5),
        forslag: visForslag().length, sager: data.sager.filter(s => !ARKIVSTATUS.includes(s.status)).length, maaledage: 21, kopiDage: 0, stigninger: [{ ord: 'børnehus*', nu: 5, normalt: .4, slags: 'stigning' as const }],
      }
    },
    async fund(s) {
      const dato = s.visning === 'opfoelgning', nu = new Date()
      const alle = data.fund.filter(f => passer(f, noter(f.id), s, data.siden, nu)).sort((a, b) => sorter(a, b, dato))
      const start = s.fra ? alle.findIndex(f => `${f.registreret}|${f.id}` === s.fra) + 1 : 0
      const fund = alle.slice(start, start + SIDELAENGDE).map(ud), sidst = fund.at(-1)
      return { fund, naeste: alle.length > start + SIDELAENGDE && sidst ? `${sidst.registreret}|${sidst.id}` : null }
    },
    async et(id) { return { fund: ud(et(id)), noter: structuredClone(noter(id)).reverse(), kontakter: kontakter({ fund: id }) } },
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
        offentliggjort: n.offentliggjort ? new Date(n.offentliggjort).toISOString() : null, registreret: new Date().toISOString(), manuel: true, hoejAktivitet: false, status: 'laest', gemt: false, antalNoter: 0, tags: [], match: [], personer: [], sager: [], billede: null, linkTitel: null, linkUrl: null })
      data.fund.push(vurderDemo(data.fund.pop()!, regler()))
      await gem(); return id
    },
    async nyNote(e, t) {
      ejer(e); const nu = new Date().toISOString(), n = { id: Math.max(0, ...data.noter.map(n => n.id), ...data.sagsnoter.map(n => n.id)) + 1, tekst: tekst(t), oprettet: nu, aendret: nu }
      if ('sag' in e) data.sagsnoter.push({ ...n, sag: e.sag }); else data.noter.push({ ...n, fund: e.fund })
      await gem(); return n
    },
    async retNote(id, t) {
      const n = [...data.noter, ...data.sagsnoter].find(n => n.id === id); if (!n) throw new Brugerfejl('Noten findes ikke længere.', 'findes_ikke', 404)
      n.tekst = tekst(t); n.aendret = new Date().toISOString(); await gem(); return { ...n }
    },
    async sletNote(id) { data.noter = data.noter.filter(n => n.id !== id); data.sagsnoter = data.sagsnoter.filter(n => n.id !== id); await gem() },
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
      const klar = l.map(p => ({ ...personFelter(p), profiler: profiler(p.profiler, [], p.foelg) })), ider: number[] = []
      for (const p of klar) { const id = nyId(data.personer); ider.push(id); data.personer.push({ id, ...p }) }
      nummer(); omregnAlle(); await gem(); return ider
    },
    async retPerson(id, p) { const x = data.personer.find(x => x.id === id); if (!x) throw new Brugerfejl('Personen findes ikke længere.', 'findes_ikke', 404); Object.assign(x, personFelter(p), { profiler: profiler(p.profiler, x.profiler, p.foelg) }); nummer(); omregnAlle(); await gem() },
    async sletPerson(id) { data.personer = data.personer.filter(p => p.id !== id); omregnAlle(); await gem() },
    async slet(ider) { data.fund = data.fund.filter(f => !ider.includes(f.id)); data.noter = data.noter.filter(n => !ider.includes(n.fund)); data.kontakter = data.kontakter.filter(k => !ider.includes(k.fund ?? 0)); for (const s of data.sager) s.fund = s.fund.filter(i => !ider.includes(i)); await gem() },
    async profiler() { return structuredClone(data.profiler) },
    async gemProfil(id, p) {
      if (!p.navn.trim()) throw new Brugerfejl('Profilen mangler et navn.')
      const ord = ordliste(p.ord); if (!ord.some(o => o.rolle === 'mindst_et')) throw new Brugerfejl('Skriv mindst ét ord under "Mindst ét af".')
      const brugt = !p.erSted && data.profiler.find(x => id !== null && x.stederFra.includes(id)); if (brugt) throw new Brugerfejl(`Profilen bruges som område i "${brugt.navn}" og skal derfor bestå af steder.`)
      const n: ProfilFuld = { ...structuredClone(p), navn: p.navn.trim(), ord, id: id ?? nyId(data.profiler), stederFra: p.erSted ? [] : p.stederFra }
      if (id === null) data.profiler.push(n); else data.profiler = data.profiler.map(x => (x.id === id ? n : x))
      omregnAlle(); await gem()
    },
    async sletProfil(id) { data.profiler = data.profiler.filter(p => p.id !== id).map(p => { const s = p.stederFra.filter(x => x !== id); return { ...p, stederFra: s, aktiv: p.aktiv && !(p.stederFra.length && !s.length) } }); omregnAlle(); await gem() },
    async proeve() { return data.fund.filter(f => !f.slettet && (f.tekst || f.overskrift)).sort((a, b) => sorter(a, b, false)).map(f => ({ id: f.id, titel: titel(f), tekst: [f.overskrift, f.tekst].filter(Boolean).join('\n'), tid: f.offentliggjort, sprog: null, manuel: f.manuel })) },
    async relevans() { return structuredClone(data.relevans) },
    async gemRelevans(r) { data.relevans = 'nulstil' in r ? { vaegte: STANDARDVAEGTE, signal: STANDARDSIGNAL, institution: STANDARDINSTITUTION } : { vaegte: r.vaegte, signal: ordliste(r.signal), institution: ordliste(r.institution) }; omregnAlle(); await gem(); return structuredClone(data.relevans) },
    async omregn() { return 0 },
    async integration() {
      const o = opgaver()
      return { satOp: true, paaPause: data.scan.pause, konto: 'demo.eksempel', fejl: null, venterTil: null, seneste: data.scan.seneste, opgaver: o.length, plan: data.scan.plan ?? 'aldrig', rundetid: rundetid(o.length), igang: 0, log: [...data.log].reverse(), ignorerede: [...data.ignorerede], oprydning: { ...data.oprydning },
        forbrug: [{ navn: 'Skrevne rækker', antal: 11240, graense: 100000 }, { navn: 'Læste rækker', antal: 402300, graense: 5000000 }, { navn: 'Kald til appen', antal: 1610, graense: 100000 }, { navn: 'Kald til Bluesky', antal: 2980, graense: null }] }
    },
    async gemIntegration(i) { if (i.paaPause !== undefined) data.scan.pause = i.paaPause; if (i.plan) data.scan.plan = i.plan; Object.assign(data.oprydning, i.oprydning); await gem() },
    async testBluesky() { return { konto: 'demo.eksempel', antal: 25 } },
    async startScan() {
      if (data.scan.pause) throw new Brugerfejl('Scanningen er sat på pause. Start den igen under Integrationer.', 'pause', 409)
      data.scan.tilbage = opgaver().length; return { antal: data.scan.tilbage }
    },
    async scanTrin() {
      await new Promise(r => setTimeout(r, 160)); data.scan.tilbage = Math.max(0, data.scan.tilbage - 3); let nye = 0
      if (!data.scan.tilbage) {
        const f = demoReserve(data.scan.reserve, nyId(data.fund), regler()), t = new Date().toISOString()
        if (f) { data.fund.push(f); data.scan.reserve++; nye = 1 }
        data.scan.seneste = t; data.log.push({ id: nyId(data.log), tid: t, resultat: 'ok', soegninger: opgaver().length, nye, fejl: null }); await gem()
      }
      return { tilbage: data.scan.tilbage, nye, fejl: null }
    },
    async ignorer(id) { const f = et(id); data.ignorerede.push({ id: nyId(data.ignorerede), navn: `${f.afsenderNavn} (${f.afsenderHandle})` }); await gem() },
    async fjernIgnorer(id) { data.ignorerede = data.ignorerede.filter(x => x.id !== id); await gem() },
    async sager() { return structuredClone({ sager: [...data.sager].sort((a, b) => +ARKIVSTATUS.includes(a.status) - +ARKIVSTATUS.includes(b.status) || (a.aendret < b.aendret ? 1 : -1)).map(tilSag), forslag: visForslag().sort((a, b) => b.uafhaengige - a.uafhaengige), graenser: data.graenser }) },
    async sag(id) { const s = sag(id); return structuredClone({ sag: tilSag(s), fund: data.fund.filter(f => s.fund.includes(f.id)).map(ud).sort((a, b) => ((a.offentliggjort ?? a.registreret) < (b.offentliggjort ?? b.registreret) ? 1 : -1)), noter: data.sagsnoter.filter(n => n.sag === id).reverse(), kontakter: kontakter({ sag: id }) }) },
    async nySag({ titel: t, ider, forslag }) {
      if (!t.trim()) throw new Brugerfejl('Giv sagen en titel.')
      const id = nyId(data.sager), nu = new Date().toISOString(); data.sager.push({ id, titel: t.trim(), status: 'research', opfoelgning: null, oprettet: nu, aendret: nu, fund: [] })
      if (ider?.length) await lager.laegISag(id, ider, forslag); else await gem(); return id
    },
    async retSag(id, b) { const s = sag(id); if (b.titel !== undefined && !b.titel.trim()) throw new Brugerfejl('Giv sagen en titel.'); Object.assign(s, b, { aendret: new Date().toISOString() }); await gem() },
    async sletSag(id) { data.sager = data.sager.filter(s => s.id !== id); data.sagsnoter = data.sagsnoter.filter(n => n.sag !== id); data.kontakter = data.kontakter.filter(k => k.sag !== id); await gem() },
    async laegISag(id, ider, forslag) { const s = sag(id); s.fund = [...new Set([...s.fund, ...ider])]; s.aendret = new Date().toISOString(); const f = data.forslag.find(f => f.id === forslag); if (f) f.tilstand = 'samlet'; await gem() },
    async tagUdAfSag(id, ider) { const s = sag(id); s.fund = s.fund.filter(x => !ider.includes(x)); await gem() },
    async saetForslag(id, tilstand) { const f = data.forslag.find(f => f.id === id); if (f) f.tilstand = tilstand; await gem() },
    async gemGraenser(g) { data.graenser = { ...g }; moenstre(); await gem() },
    async moenstre() { moenstre(); await gem() },
    async nyKontakt(e, k) { ejer(e); const n = { id: nyId(data.kontakter), ...kontakt(k) }; data.kontakter.push({ ...n, ...e }); await gem(); return n },
    async retKontakt(id, k) { const x = data.kontakter.find(x => x.id === id); if (!x) throw new Brugerfejl('Kontakten findes ikke længere.', 'findes_ikke', 404); Object.assign(x, kontakt(k)); await gem(); return { id, ...kontakt(k) } },
    async sletKontakt(id) { data.kontakter = data.kontakter.filter(k => k.id !== id); await gem() },
    async statistik(dage) {
      return optaelStatistik(dage, data.fund.map(f => ({ id: f.id, tid: f.registreret, manuel: f.manuel, status: f.status, gemt: f.gemt, sag: data.sager.some(s => s.fund.includes(f.id)) })), data.profiler, data.fund.flatMap(f => f.match.map(m => ({ fund: f.id, ...m }))), data.sager.map(s => s.oprettet), new Date())
    },
    async eksport(alt) {
      const arbejdet = (f: Fund) => alt || f.manuel || f.gemt || !!f.opfoelgning || !['ulaest', 'laest', 'irrelevant'].includes(f.status) || !!f.antalNoter || !!f.tags.length || !!f.sager.length || data.kontakter.some(k => k.fund === f.id), n = <T,>(f: Fund, v: T) => (f.manuel ? v : null)
      return structuredClone({
        fund: data.fund.map(ud).filter(arbejdet).map(f => ({ id: f.id, platform: data.platforme.find(p => p.id === f.platform)?.navn ?? f.platform, url: f.url, registreret: f.registreret, offentliggjort: f.offentliggjort, overskrift: n(f, f.overskrift), tekst: n(f, f.tekst), afsender: n(f, f.afsenderNavn), forum: n(f, f.forum), status: f.status, gemt: f.gemt, opfoelgning: f.opfoelgning, relevans: f.score, tags: f.tags, profiler: [...new Set(f.match.map(m => data.profiler.find(p => p.id === m.profil)?.navn ?? ''))].filter(Boolean), sager: f.sager.map(s => s.id) })),
        noter: [...data.noter.map(x => ({ fund: x.fund, sag: null, tekst: x.tekst, oprettet: x.oprettet })), ...data.sagsnoter.map(x => ({ fund: null, sag: x.sag, tekst: x.tekst, oprettet: x.oprettet }))],
        sager: data.sager.map(({ id, titel, status, opfoelgning, oprettet }) => ({ id, titel, status, opfoelgning, oprettet })), kontakter: data.kontakter.map(({ fund, sag, navn, rolle, telefon, mail }) => ({ fund: fund ?? null, sag: sag ?? null, navn, rolle, telefon, mail })),
      })
    },
    // Opdigtede data må aldrig kunne havne i den rigtige database
    async kopi() { throw new Brugerfejl('Demoen kan ikke sikkerhedskopieres.') },
    async kopiTaget() {},
    async laegKopiInd() { throw new Brugerfejl('Demoen kan ikke få lagt en kopi ind.') },
    async indstillinger() { return { navn: data.navn } },
    async gemIndstillinger(i) { if (!i.navn.trim()) throw new Brugerfejl('Skriv et navn.'); data.navn = i.navn.trim(); await gem(); return { navn: data.navn } },
  }
  return lager
}

export const sletDemo = () => new Promise<void>((ok, nej) => {
  try { const r = indexedDB.deleteDatabase(NAVN); r.onsuccess = () => ok(); r.onerror = () => nej(r.error); r.onblocked = () => ok() } catch { ok() }
})
