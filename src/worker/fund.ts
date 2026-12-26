import { ARKIVSTATUS, Brugerfejl, HOEJ_RELEVANS, SIDELAENGDE, STATUSSER, VISNINGER } from '../faelles/typer'
import type { Aendring, Detalje, Ejer, Foer, Fund, Kontakt, Note, NytFund, Overblik, Profil, Side, Spoergsmaal, Status } from '../faelles/typer'
import { laesLink } from '../faelles/link'
import { normaliser, titel } from '../faelles/tekst'
import { saet, sletFund, vurderFund } from './scan'

export const nuIso = () => new Date().toISOString()
const ARKIV = ARKIVSTATUS.map(s => `'${s}'`).join(',')
export const FELTER = `f.*,a.status,a.gemt,a.opfoelgning,
 (SELECT count(*) FROM noter n WHERE n.fund_id=f.id) antal_noter,
 (SELECT json_group_array(t.navn) FROM fund_tags ft JOIN tags t ON t.id=ft.tag_id WHERE ft.fund_id=f.id) tags,
 (SELECT json_group_array(json_object('profil',m.profil_id,'ord',m.ord)) FROM fund_match m WHERE m.fund_id=f.id) traef,
 (SELECT json_group_array(json_object('id',p.id,'navn',p.navn)) FROM fund_person fp JOIN personer p ON p.id=fp.person_id WHERE fp.fund_id=f.id) personer,
 (SELECT json_group_array(json_object('id',s.id,'titel',s.titel)) FROM sag_fund sf JOIN sager s ON s.id=sf.sag_id WHERE sf.fund_id=f.id) sager`

type Raekke = Record<string, any>
export const tilFund = (r: Raekke): Fund => ({
  id: r.id, platform: r.platform_id, url: r.url, traadUrl: r.traad_url, afsenderNavn: r.afsender_navn, afsenderHandle: r.afsender_handle, afsenderUrl: r.afsender_url,
  forum: r.forum, overskrift: r.overskrift, tekst: r.tekst, offentliggjort: r.offentliggjort, registreret: r.registreret, svar: r.svar, reaktioner: r.reaktioner, delinger: r.delinger,
  manuel: !!r.manuel, slettet: r.slettet_hos_kilden, score: r.score, forklaring: r.score_forklaring ? JSON.parse(r.score_forklaring) : null, hoejAktivitet: !!r.hoej_aktivitet,
  status: r.status, gemt: !!r.gemt, opfoelgning: r.opfoelgning, antalNoter: r.antal_noter, tags: JSON.parse(r.tags), match: JSON.parse(r.traef), personer: JSON.parse(r.personer), sager: JSON.parse(r.sager), billede: r.billede_url, linkTitel: r.link_titel, linkUrl: r.link_url,
})

const graense = (db: D1Database) => db.prepare(`SELECT vaerdi FROM indstillinger WHERE noegle='forrige_besoeg'`).first<string>('vaerdi').then(v => v ?? '')

function betingelser(s: Spoergsmaal, siden: string): { hvor: string[]; v: unknown[] } {
  const hvor: string[] = [], v: unknown[] = []
  const p = (x: unknown) => { v.push(x); return '?' + v.length }
  if (s.visning === 'arkiv') hvor.push(`a.status IN(${ARKIV})`)
  else if (s.visning !== 'soeg' && s.visning !== 'gemte') hvor.push(`a.status NOT IN(${ARKIV})`)
  if (s.visning === 'nye') hvor.push(`f.manuel=0 AND f.registreret>${p(siden)}`)
  if (s.visning === 'doegn') hvor.push(`f.registreret>${p(new Date(Date.now() - 864e5).toISOString())}`)
  if (s.visning === 'gemte') hvor.push('a.gemt=1')
  if (s.visning === 'opfoelgning') hvor.push(`a.status='opfoelgning'`)
  if (s.visning === 'profil') hvor.push(`f.id IN(SELECT fund_id FROM fund_match WHERE profil_id=${p(s.profil ?? 0)})`)
  if (s.visning === 'soeg') for (const ord of normaliser(s.q ?? '').split(/\s+/).filter(Boolean).slice(0, 6)) {
    const m = p('%' + ord.replace(/[\\%_]/g, '\\$&') + '%')
    hvor.push(`(f.soegetekst LIKE ${m} ESCAPE '\\' OR EXISTS(SELECT 1 FROM noter n WHERE n.fund_id=f.id AND n.soegetekst LIKE ${m} ESCAPE '\\'))`)
  }
  const f = s.filter
  if (f === 'ulaeste') hvor.push(`a.status='ulaest'`)
  if (f === 'manuel') hvor.push('f.manuel=1')
  if (f === 'aktivitet') hvor.push('f.hoej_aktivitet=1')
  if (f === 'relevans') hvor.push(`f.score>=${HOEJ_RELEVANS}`)
  if (f.startsWith('p:')) hvor.push(`f.platform_id=${p(f.slice(2))} AND f.manuel=0`)
  if (f.startsWith('s:')) hvor.push(`a.status=${p(f.slice(2))}`)
  return { hvor, v }
}

export function laesSpoergsmaal(q: URLSearchParams): Spoergsmaal {
  const visning = q.get('visning') ?? 'alle', filter = q.get('filter') ?? 'alle'
  if (!(VISNINGER as readonly string[]).includes(visning)) throw new Brugerfejl('Ukendt visning.')
  if (!/^(alle|ulaeste|manuel|aktivitet|relevans|p:[a-z0-9_-]{1,40}|s:[a-z]{1,20})$/.test(filter)) throw new Brugerfejl('Ukendt filter.')
  return { visning: visning as Spoergsmaal['visning'], filter: filter as Spoergsmaal['filter'], profil: Number(q.get('profil')) || undefined, q: (q.get('q') ?? '').slice(0, 100), fra: q.get('fra') ?? undefined }
}

export async function hentFund(db: D1Database, s: Spoergsmaal): Promise<Side> {
  if (s.visning === 'soeg' && !s.q?.trim()) return { fund: [], naeste: null }
  const { hvor, v } = betingelser(s, s.visning === 'nye' ? await graense(db) : '')
  // Opfølgning sorteres efter dato og er kort. Resten bladres med et fast mærke, så intet springes over
  const dato = s.visning === 'opfoelgning', antal = dato ? 200 : SIDELAENGDE
  if (s.fra && !dato) {
    const [t, id] = s.fra.split('|')
    v.push(t, Number(id)); const n = v.length
    hvor.push(`(f.registreret<?${n - 1} OR (f.registreret=?${n - 1} AND f.id<?${n}))`)
  }
  const r = await db.prepare(`SELECT ${FELTER} FROM fund f JOIN arbejde a ON a.fund_id=f.id ${hvor.length ? 'WHERE ' + hvor.join(' AND ') : ''}
    ORDER BY ${dato ? 'a.opfoelgning IS NULL,a.opfoelgning,' : ''}f.registreret DESC,f.id DESC LIMIT ${antal + 1}`).bind(...v).all<Raekke>()
  const fund = r.results.slice(0, antal).map(tilFund), s0 = fund.at(-1)
  return { fund, naeste: !dato && r.results.length > antal && s0 ? `${s0.registreret}|${s0.id}` : null }
}

export async function hentEt(db: D1Database, id: number): Promise<Detalje> {
  const [f, n, k] = await db.batch<Raekke>([
    db.prepare(`SELECT ${FELTER} FROM fund f JOIN arbejde a ON a.fund_id=f.id WHERE f.id=?`).bind(id),
    db.prepare('SELECT id,tekst,oprettet,aendret FROM noter WHERE fund_id=? ORDER BY id DESC').bind(id),
    db.prepare('SELECT id,navn,rolle,telefon,mail FROM kontaktpersoner WHERE fund_id=? ORDER BY id').bind(id),
  ])
  if (!f.results[0]) throw new Brugerfejl('Fundet findes ikke længere.', 'findes_ikke', 404)
  return { fund: tilFund(f.results[0]), noter: n.results as unknown as Note[], kontakter: k.results as unknown as Kontakt[] }
}

export async function hentOverblik(db: D1Database, satOp = false): Promise<Overblik> {
  const siden = await graense(db)
  const aktiv = `JOIN arbejde a ON a.fund_id=f.id WHERE a.status NOT IN(${ARKIV})`
  const r = await db.batch<Raekke>([
    db.prepare(`SELECT count(*) n FROM fund f ${aktiv} AND f.manuel=0 AND f.registreret>?`).bind(siden),
    db.prepare(`SELECT count(*) n FROM fund f ${aktiv} AND f.registreret>?`).bind(new Date(Date.now() - 864e5).toISOString()),
    db.prepare(`SELECT count(*) n FROM arbejde WHERE gemt=1`),
    db.prepare(`SELECT count(*) n FROM arbejde WHERE status='opfoelgning'`),
    db.prepare(`SELECT EXISTS(SELECT 1 FROM fund WHERE manuel=1) m,EXISTS(SELECT 1 FROM fund WHERE hoej_aktivitet=1) k,EXISTS(SELECT 1 FROM fund WHERE score>=60) r`),
    db.prepare(`SELECT p.id FROM platforme p WHERE EXISTS(SELECT 1 FROM fund f WHERE f.platform_id=p.id AND f.manuel=0) ORDER BY p.sortering`),
    db.prepare(`SELECT p.id,p.navn,p.farve,(SELECT count(DISTINCT m.fund_id) FROM arbejde a JOIN fund_match m ON m.fund_id=a.fund_id WHERE a.status='ulaest' AND m.profil_id=p.id) ulaeste FROM soegeprofiler p WHERE p.aktiv=1 ORDER BY p.sortering,p.id`),
    db.prepare(`SELECT f.id,f.overskrift,f.tekst,f.slettet_hos_kilden slettet,a.opfoelgning dato,0 sag FROM arbejde a JOIN fund f ON f.id=a.fund_id WHERE a.opfoelgning IS NOT NULL AND a.status NOT IN(${ARKIV}) UNION ALL SELECT id,titel,NULL,NULL,opfoelgning,1 FROM sager WHERE opfoelgning IS NOT NULL AND status NOT IN(${ARKIV}) ORDER BY dato LIMIT 5`),
    db.prepare(`SELECT m.ord,count(DISTINCT m.fund_id) antal FROM fund f JOIN fund_match m ON m.fund_id=f.id WHERE f.registreret>? GROUP BY m.ord ORDER BY antal DESC,m.ord LIMIT 6`).bind(new Date(Date.now() - 864e5).toISOString()),
    db.prepare(`SELECT noegle,vaerdi FROM indstillinger WHERE noegle IN('seneste_scanning','bluesky_fejl','bluesky_pause','maaling_start','stigninger','seneste_kopi') UNION ALL SELECT 'start',koert FROM skemaversion WHERE version=1`),
    db.prepare(`SELECT (SELECT count(*) FROM sagsforslag WHERE tilstand='ny') f,(SELECT count(*) FROM sager WHERE status NOT IN(${ARKIV})) s`),
  ])
  const valg = Object.fromEntries(r[9].results.map(x => [x.noegle, x.vaerdi]))
  const n = (i: number) => r[i].results[0].n as number, h = r[4].results[0]
  return {
    nye: n(0), doegn: n(1), gemte: n(2), opfoelgning: n(3), harManuel: !!h.m, harAktivitet: !!h.k, harRelevans: !!h.r,
    platforme: r[5].results.map(x => x.id), profiler: r[6].results as unknown as Profil[],
    emner: r[8].results as any, scan: { satOp, seneste: valg.seneste_scanning ?? null, fejl: valg.bluesky_fejl || null, paaPause: valg.bluesky_pause === '1' },
    kommende: r[7].results.map(x => ({ id: x.id, titel: titel(x as any), dato: x.dato, ...(x.sag ? { sag: true } : {}) })),
    forslag: r[10].results[0].f, sager: r[10].results[0].s, maaledage: valg.maaling_start ? Math.floor((Date.now() - Date.parse(valg.maaling_start)) / 864e5) : 0, stigninger: valg.stigninger ? JSON.parse(valg.stigninger) : [],
    kopiDage: Math.floor((Date.now() - Date.parse(valg.seneste_kopi ?? valg.start)) / 864e5),
  }
}

export const erDato = (s: unknown) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s))
const erStatus = (s: unknown): s is Status => (STATUSSER as readonly unknown[]).includes(s)
export function laesIder(x: unknown): number[] {
  if (!Array.isArray(x) || !x.length || x.length > 500 || !x.every(i => Number.isSafeInteger(i) && i > 0)) throw new Brugerfejl('Vælg mellem 1 og 500 fund.')
  return x
}

/** Ændrer ét eller flere fund og returnerer den tidligere tilstand, så det kan fortrydes */
export async function aendr(db: D1Database, ider: unknown, a: Aendring): Promise<Foer[]> {
  const liste = JSON.stringify(laesIder(ider)), saet: string[] = [], v: unknown[] = [liste, nuIso()]
  if (a.status !== undefined) { if (!erStatus(a.status)) throw new Brugerfejl('Ukendt status.'); v.push(a.status); saet.push(`status=?${v.length}`) }
  if (a.gemt !== undefined) { v.push(a.gemt ? 1 : 0); saet.push(`gemt=?${v.length}`) }
  if (a.opfoelgning !== undefined) { if (a.opfoelgning !== null && !erDato(a.opfoelgning)) throw new Brugerfejl('Datoen er ikke gyldig.'); v.push(a.opfoelgning); saet.push(`opfoelgning=?${v.length}`) }
  if (!saet.length) throw new Brugerfejl('Der er ikke noget at ændre.')
  const [f] = await db.batch<Raekke>([
    db.prepare('SELECT fund_id id,status,gemt,opfoelgning FROM arbejde WHERE fund_id IN(SELECT value FROM json_each(?))').bind(liste),
    db.prepare(`UPDATE arbejde SET ${saet.join(',')},aendret=?2 WHERE fund_id IN(SELECT value FROM json_each(?1))`).bind(...v),
  ])
  return f.results.map(r => ({ id: r.id, status: r.status, gemt: !!r.gemt, opfoelgning: r.opfoelgning }))
}

export async function gendan(db: D1Database, foer: unknown) {
  if (!Array.isArray(foer) || foer.length > 500 || !foer.every(f => f && Number.isSafeInteger(f.id) && erStatus(f.status) && (f.opfoelgning === null || erDato(f.opfoelgning)))) throw new Brugerfejl('Det kan ikke fortrydes.')
  await db.prepare(`UPDATE arbejde SET status=j.value->>'status',gemt=CASE WHEN j.value->>'gemt' THEN 1 ELSE 0 END,opfoelgning=j.value->>'opfoelgning',aendret=?2
    FROM json_each(?1) j WHERE arbejde.fund_id=j.value->>'id'`).bind(JSON.stringify(foer), nuIso()).run()
}

export async function alleLaest(db: D1Database, s: Spoergsmaal): Promise<Foer[]> {
  const { hvor, v } = betingelser(s, s.visning === 'nye' ? await graense(db) : '')
  const r = await db.prepare(`SELECT f.id FROM fund f JOIN arbejde a ON a.fund_id=f.id WHERE ${[`a.status='ulaest'`, ...hvor].join(' AND ')} LIMIT 500`).bind(...v).all<{ id: number }>()
  return r.results.length ? aendr(db, r.results.map(x => x.id), { status: 'laest' }) : []
}

export const kort = (s: unknown, maks: number) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, maks) : null)

export async function tilfoej(db: D1Database, n: NytFund): Promise<number> {
  const egne = await db.prepare('SELECT id,vaert FROM platforme WHERE egen=1').all<{ id: string; vaert: string | null }>()
  const { url, platform } = laesLink(String(n.url ?? ''), egne.results)
  const findes = await db.prepare('SELECT id FROM fund WHERE platform_id=? AND ekstern_id=?').bind(platform, url).first<number>('id')
  if (findes) throw new Brugerfejl('Du har allerede gemt det opslag.', 'findes', 409, { id: findes })
  const t = kort(n.tekst, 20000), o = kort(n.overskrift, 300), a = kort(n.afsender, 200), fo = kort(n.forum, 200), nu = nuIso()
  const tid = n.offentliggjort && !isNaN(Date.parse(n.offentliggjort)) ? new Date(n.offentliggjort).toISOString() : null
  const r = await db.batch([
    db.prepare('INSERT INTO fund(platform_id,ekstern_id,url,afsender_navn,forum,overskrift,tekst,soegetekst,offentliggjort,registreret,manuel) VALUES(?,?,?,?,?,?,?,?,?,?,1)')
      .bind(platform, url, url, a, fo, o, t, normaliser([o, t, a, fo].filter(Boolean).join('\n')), tid, nu),
    db.prepare(`INSERT INTO arbejde(fund_id,status,aendret) SELECT id,'laest',? FROM fund WHERE platform_id=? AND ekstern_id=?`).bind(nu, platform, url),
  ])
  const id = r[0].meta.last_row_id
  await vurderFund(db, id, [o, t].filter(Boolean).join('\n'), tid)
  await saet(db, 'moenstre_venter', '1').run()
  return id
}
/** Sletter for altid. Kan ikke fortrydes, og browseren spørger derfor først */
export async function slet(db: D1Database, ider: unknown) { await db.batch(sletFund(db, laesIder(ider))) }

function laesNote(t: unknown) {
  if (typeof t !== 'string' || !t.trim()) throw new Brugerfejl('Noten er tom.')
  if (t.length > 20000) throw new Brugerfejl('Noten er for lang. Der er plads til 20.000 tegn.')
  return t.trim()
}
/** Et fund eller en sag. Kolonnenavnet kommer aldrig fra brugeren */
export function laesEjer(b: any): { tabel: 'fund' | 'sager'; kolonne: 'fund_id' | 'sag_id'; id: number } {
  const fund = Number(b?.fund) || 0, sag = Number(b?.sag) || 0
  return sag ? { tabel: 'sager', kolonne: 'sag_id', id: sag } : { tabel: 'fund', kolonne: 'fund_id', id: fund }
}
export async function nyNote(db: D1Database, ejer: Ejer, tekst: unknown): Promise<Note> {
  const t = laesNote(tekst), nu = nuIso(), e = laesEjer(ejer)
  const r = await db.prepare(`INSERT INTO noter(${e.kolonne},tekst,soegetekst,oprettet,aendret) SELECT id,?2,?3,?4,?4 FROM ${e.tabel} WHERE id=?1 RETURNING id,tekst,oprettet,aendret`).bind(e.id, t, normaliser(t), nu).first<Note>()
  if (!r) throw new Brugerfejl(e.tabel === 'fund' ? 'Fundet findes ikke længere.' : 'Sagen findes ikke længere.', 'findes_ikke', 404)
  return r
}
export async function retNote(db: D1Database, id: number, tekst: unknown): Promise<Note> {
  const t = laesNote(tekst)
  const r = await db.prepare('UPDATE noter SET tekst=?2,soegetekst=?3,aendret=?4 WHERE id=?1 RETURNING id,tekst,oprettet,aendret').bind(id, t, normaliser(t), nuIso()).first<Note>()
  if (!r) throw new Brugerfejl('Noten findes ikke længere.', 'findes_ikke', 404)
  return r
}
export const sletNote = (db: D1Database, id: number) => db.prepare('DELETE FROM noter WHERE id=?').bind(id).run()

export async function saetTags(db: D1Database, fund: number, tags: unknown): Promise<string[]> {
  if (!Array.isArray(tags) || tags.length > 20 || !tags.every(t => typeof t === 'string' && t.trim() && t.length <= 40)) throw new Brugerfejl('Brug højst 20 emneord på hver højst 40 tegn.')
  const j = JSON.stringify([...new Set(tags.map(t => t.trim()))])
  const r = await db.batch<{ navn: string }>([
    db.prepare('INSERT OR IGNORE INTO tags(navn) SELECT value FROM json_each(?)').bind(j),
    db.prepare('DELETE FROM fund_tags WHERE fund_id=?').bind(fund),
    db.prepare('INSERT OR IGNORE INTO fund_tags SELECT f.id,t.id FROM fund f,tags t WHERE f.id=?1 AND t.navn IN(SELECT value FROM json_each(?2))').bind(fund, j),
    db.prepare('DELETE FROM tags WHERE id NOT IN(SELECT tag_id FROM fund_tags)'),
    db.prepare('SELECT t.navn FROM fund_tags ft JOIN tags t ON t.id=ft.tag_id WHERE ft.fund_id=?').bind(fund),
  ])
  return r[4].results.map(x => x.navn)
}

/** Et besøg slutter efter 30 minutter uden aktivitet. "Nye fund" regnes fra det forrige besøg. */
export async function besoeg(db: D1Database, nu = new Date()) {
  const s = await db.prepare(`SELECT vaerdi FROM indstillinger WHERE noegle='sidste_aktivitet'`).first<string>('vaerdi')
  const skriv = 'INSERT INTO indstillinger VALUES(?,?) ON CONFLICT DO UPDATE SET vaerdi=excluded.vaerdi'
  const nyt = s && +nu - Date.parse(s) > 30 * 6e4
  await db.batch([db.prepare(skriv).bind('sidste_aktivitet', nu.toISOString()), ...(nyt ? [db.prepare(skriv).bind('forrige_besoeg', s)] : [])])
}

