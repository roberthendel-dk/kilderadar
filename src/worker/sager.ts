import { ARKIVSTATUS, Brugerfejl, SAGSSTATUSSER, type Ejer, type Kontakt, type KontaktInd, type Note, type Sag, type Sagsdetalje, type Sagsside, type Statistik } from '../faelles/typer'
import { afstem, erBredt, findMoenstre, findStigninger, samledeISag, STANDARDGRAENSER, TIMEVALG, type Gammelt, type Graenser, type MFund, type Optaelling } from '../faelles/moenstre'
import { lavForslag, optaelStatistik, STATISTIKDAGE, type Talraekke } from '../faelles/sager'
import { visOrd } from '../faelles/regler'
import { erDato, FELTER, kort, laesEjer, laesIder, nuIso, tilFund } from './fund'
import { hentValg, saet } from './scan'

type R = Record<string, any>
const TIME = 36e5, DAG = 864e5, iso = (ms: number) => new Date(ms).toISOString()
const ARKIV = ARKIVSTATUS.map(s => `'${s}'`).join(',')

// ---------- Mulige historier ----------

const laesGraenser = (v?: string): Graenser => (v ? JSON.parse(v) : STANDARDGRAENSER)
export async function gemGraenser(db: D1Database, g: Graenser) {
  if (!Number.isInteger(g?.afsendere) || g.afsendere < 2 || g.afsendere > 10 || !TIMEVALG.includes(g.timer)) throw new Brugerfejl('Vælg mellem 2 og 10 afsendere.')
  await saet(db, 'graenser', JSON.stringify({ afsendere: g.afsendere, timer: g.timer })).run()
  await koerMoenstre(db)
}

/** Emner er ord fra emneprofiler og signalord fra forklaringen. Databasen finder kandidaterne, så Workeren kun læser de opslag, det gælder */
const KANDIDATER = `WITH k AS MATERIALIZED(SELECT f.id,coalesce(f.afsender_id,f.afsender_navn,f.forum,f.platform_id) a,f.score_forklaring s FROM fund f JOIN arbejde w ON w.fund_id=f.id WHERE f.registreret>?1 AND coalesce(f.offentliggjort,f.registreret)>?1 AND f.slettet_hos_kilden IS NULL AND w.status<>'irrelevant'),
 st AS(SELECT DISTINCT m.fund_id,m.ord FROM k JOIN fund_match m ON m.fund_id=k.id JOIN soegeprofiler p ON p.id=m.profil_id AND p.er_sted=1),
 em AS(SELECT m.fund_id,m.ord FROM k JOIN fund_match m ON m.fund_id=k.id JOIN soegeprofiler p ON p.id=m.profil_id AND p.er_sted=0 UNION SELECT k.id,o.value FROM k,json_each(k.s) g,json_each(g.value->'ord') o WHERE g.value->>'slags'='signal')
 SELECT st.ord sted,em.ord emne,json_group_array(DISTINCT k.id) fund FROM k JOIN st ON st.fund_id=k.id JOIN em ON em.fund_id=k.id GROUP BY 1,2 HAVING count(DISTINCT k.a)>=?2 ORDER BY count(DISTINCT k.id) DESC,1,2 LIMIT 60`
const MAKS_FUND = 80

export async function koerMoenstre(db: D1Database, nu = Date.now()) {
  const v = await hentValg(db, ['graenser', 'seneste_scanning', 'maaling_start']), g = laesGraenser(v.graenser), t = iso(nu)
  // Et døgn regnes tilbage fra seneste scanning. Ellers ville tallet falde hen over dagen, når der kun søges om morgenen
  const slut = v.seneste_scanning && v.seneste_scanning < t ? Date.parse(v.seneste_scanning) : nu, d1 = iso(slut - DAG)
  const [kand, inst, gamle, foerste, tal] = await db.batch<R>([
    db.prepare(KANDIDATER).bind(iso(nu - g.timer * TIME), g.afsendere),
    db.prepare(`SELECT ord,match FROM scoreregler WHERE kategori='institution'`),
    db.prepare('SELECT id,fund_ider,uafhaengige,tilstand FROM sagsforslag'),
    db.prepare('SELECT min(registreret) t FROM fund WHERE manuel=0'),
    db.prepare(`WITH x AS(SELECT m.ord,coalesce(f.offentliggjort,f.registreret) t,f.afsender_id a FROM fund f JOIN fund_match m ON m.fund_id=f.id WHERE f.manuel=0 AND f.registreret>?1)
      SELECT ord,count(DISTINCT CASE WHEN t>?2 THEN a END) nu,count(DISTINCT CASE WHEN t<=?2 AND t>?3 THEN a||substr(t,1,10) END) foer,max(t<=?3) tidligere FROM x GROUP BY ord HAVING nu>=2 ORDER BY nu DESC LIMIT 60`).bind(iso(slut - 60 * DAG), d1, iso(slut - 29 * DAG)),
  ])
  const start = v.maaling_start ?? foerste.results[0]?.t ?? null, institution = inst.results.map(x => visOrd(x as any))
  const grupper = kand.results.map(x => ({ sted: x.sted as string, emne: x.emne as string, fund: JSON.parse(x.fund) as number[] })).filter(x => !erBredt(x.emne, institution))
  const ider = [...new Set(grupper.flatMap(x => x.fund))].sort((a, b) => b - a).slice(0, MAKS_FUND)
  const st: D1PreparedStatement[] = []
  if (ider.length) {
    const r = await db.prepare(`SELECT id,platform_id platform,afsender_id afsenderId,afsender_navn navn,forum,substr(coalesce(overskrift||char(10),'')||coalesce(tekst,''),1,700) tekst,link_url link,coalesce(offentliggjort,registreret) tid,(SELECT json_group_array(sag_id) FROM sag_fund WHERE fund_id=fund.id) sager FROM fund WHERE id IN(SELECT value FROM json_each(?))`).bind(JSON.stringify(ider)).all<R>()
    const fund = r.results.map(x => ({ ...x, sager: JSON.parse(x.sager) }) as MFund), m = new Map(fund.map(f => [f.id, f]))
    const fundet = findMoenstre(grupper, fund, g.afsendere).filter(x => !samledeISag(x.fund.map(id => m.get(id)!)))
    for (const { id, m: x } of afstem(fundet, gamle.results.map((y): Gammelt => ({ id: y.id, fund: JSON.parse(y.fund_ider), uafhaengige: y.uafhaengige, tilstand: y.tilstand })), g.afsendere)) {
      const b = JSON.stringify({ steder: x.steder, emner: x.emner }), f = JSON.stringify(x.fund.slice(0, 50))
      st.push(id === null
        ? db.prepare(`INSERT INTO sagsforslag(noegle,begrundelse,fund_ider,uafhaengige,oprettet,aendret) VALUES(?1,?2,?3,?4,?5,?5) ON CONFLICT DO NOTHING`).bind(`${x.steder[0]}|${x.emner[0]}|${x.fund.at(-1)}`, b, f, x.uafhaengige, t)
        : db.prepare(`UPDATE sagsforslag SET begrundelse=?2,fund_ider=?3,uafhaengige=?4,tilstand='ny',aendret=?5 WHERE id=?1`).bind(id, b, f, x.uafhaengige, t))
    }
  }
  const dage = start ? Math.floor((slut - Date.parse(start)) / DAG) : 0
  const stigninger = findStigninger(tal.results.filter(x => !erBredt(x.ord, institution)).map((x): Optaelling => ({ ord: x.ord, nu: x.nu, foer: x.foer, dage, tidligere: !!x.tidligere })))
  await db.batch([...st, saet(db, 'stigninger', JSON.stringify(stigninger)), saet(db, 'moenstre_venter', '0'), ...(start && !v.maaling_start ? [saet(db, 'maaling_start', start)] : [])])
}

export async function saetForslag(db: D1Database, id: number, tilstand: unknown) {
  if (tilstand !== 'ny' && tilstand !== 'afvist') throw new Brugerfejl('Ukendt valg.')
  if (!(await db.prepare('UPDATE sagsforslag SET tilstand=?,aendret=? WHERE id=?').bind(tilstand, nuIso(), id).run()).meta.changes) throw new Brugerfejl('Forslaget findes ikke længere.', 'findes_ikke', 404)
}

// ---------- Sager ----------

const SAG = `s.id,s.titel,s.status,s.opfoelgning,s.oprettet,s.aendret,(SELECT count(*) FROM sag_fund x WHERE x.sag_id=s.id) antalFund,(SELECT count(*) FROM noter n WHERE n.sag_id=s.id) antalNoter,(SELECT json_group_array(DISTINCT f.platform_id) FROM sag_fund x JOIN fund f ON f.id=x.fund_id WHERE x.sag_id=s.id) platforme`
const tilSag = (r: R): Sag => ({ ...(r as Sag), platforme: JSON.parse(r.platforme) })

export async function hentSager(db: D1Database): Promise<Sagsside> {
  const [s, f, g] = await db.batch<R>([
    db.prepare(`SELECT ${SAG} FROM sager s ORDER BY s.status IN(${ARKIV}),s.aendret DESC LIMIT 300`),
    db.prepare(`SELECT id,begrundelse,fund_ider FROM sagsforslag WHERE tilstand='ny' ORDER BY uafhaengige DESC,id DESC LIMIT 8`),
    db.prepare(`SELECT vaerdi FROM indstillinger WHERE noegle='graenser'`),
  ])
  const graenser = laesGraenser(g.results[0]?.vaerdi), raa = f.results.map(x => ({ id: x.id as number, ...(JSON.parse(x.begrundelse) as { steder: string[]; emner: string[] }), ider: JSON.parse(x.fund_ider) as number[] }))
  const fund = raa.length ? (await db.prepare(`SELECT ${FELTER} FROM fund f JOIN arbejde a ON a.fund_id=f.id WHERE f.id IN(SELECT value FROM json_each(?))`).bind(JSON.stringify([...new Set(raa.flatMap(x => x.ider))])).all<R>()).results.map(tilFund) : []
  const { forslag, faldet } = lavForslag(raa, fund, graenser.afsendere)
  // Forslag, som ikke længere holder, fordi opslagene er slettet, fravalgt eller samlet, forsvinder
  if (faldet.length) await db.prepare(`DELETE FROM sagsforslag WHERE tilstand='ny' AND id IN(SELECT value FROM json_each(?))`).bind(JSON.stringify(faldet)).run()
  return { sager: s.results.map(tilSag), forslag, graenser }
}
export async function hentSag(db: D1Database, id: number): Promise<Sagsdetalje> {
  const [s, f, n, k] = await db.batch<R>([
    db.prepare(`SELECT ${SAG} FROM sager s WHERE s.id=?`).bind(id),
    db.prepare(`SELECT ${FELTER} FROM sag_fund sf JOIN fund f ON f.id=sf.fund_id JOIN arbejde a ON a.fund_id=f.id WHERE sf.sag_id=? ORDER BY coalesce(f.offentliggjort,f.registreret) DESC,f.id DESC LIMIT 200`).bind(id),
    db.prepare('SELECT id,tekst,oprettet,aendret FROM noter WHERE sag_id=? ORDER BY id DESC').bind(id),
    db.prepare('SELECT id,navn,rolle,telefon,mail FROM kontaktpersoner WHERE sag_id=? ORDER BY id').bind(id),
  ])
  if (!s.results[0]) throw vaek()
  return { sag: tilSag(s.results[0]), fund: f.results.map(tilFund), noter: n.results as unknown as Note[], kontakter: k.results as unknown as Kontakt[] }
}
const vaek = () => new Brugerfejl('Sagen findes ikke længere.', 'findes_ikke', 404)
const laesTitel = (t: unknown) => { const x = kort(t, 200); if (!x) throw new Brugerfejl('Giv sagen en titel.'); return x }
const ind = (db: D1Database, sag: number, j: string) => db.prepare('INSERT OR IGNORE INTO sag_fund SELECT ?1,id FROM fund WHERE id IN(SELECT value FROM json_each(?2))').bind(sag, j)
const samlet = (db: D1Database, forslag: unknown) => (Number.isSafeInteger(forslag) ? [db.prepare(`UPDATE sagsforslag SET tilstand='samlet',aendret=? WHERE id=?`).bind(nuIso(), forslag)] : [])

export async function nySag(db: D1Database, b: { titel?: unknown; ider?: unknown; forslag?: unknown }): Promise<number> {
  const t = laesTitel(b.titel), j = b.ider === undefined ? null : JSON.stringify(laesIder(b.ider)), nu = nuIso()
  const id = (await db.prepare(`INSERT INTO sager(titel,status,oprettet,aendret) VALUES(?1,'research',?2,?2) RETURNING id`).bind(t, nu).first<number>('id'))!
  if (j) await db.batch([ind(db, id, j), ...samlet(db, b.forslag)])
  return id
}
export async function retSag(db: D1Database, id: number, b: { titel?: unknown; status?: unknown; opfoelgning?: unknown }) {
  const saet: string[] = [], v: unknown[] = [id, nuIso()]
  if (b.titel !== undefined) { v.push(laesTitel(b.titel)); saet.push(`titel=?${v.length}`) }
  if (b.status !== undefined) { if (!(SAGSSTATUSSER as readonly unknown[]).includes(b.status)) throw new Brugerfejl('Ukendt status.'); v.push(b.status); saet.push(`status=?${v.length}`) }
  if (b.opfoelgning !== undefined) { if (b.opfoelgning !== null && !erDato(b.opfoelgning)) throw new Brugerfejl('Datoen er ikke gyldig.'); v.push(b.opfoelgning); saet.push(`opfoelgning=?${v.length}`) }
  if (!saet.length) throw new Brugerfejl('Der er ikke noget at ændre.')
  if (!(await db.prepare(`UPDATE sager SET ${saet.join(',')},aendret=?2 WHERE id=?1`).bind(...v).run()).meta.changes) throw vaek()
}
export const sletSag = (db: D1Database, id: number) => db.prepare('DELETE FROM sager WHERE id=?').bind(id).run()
export async function laegISag(db: D1Database, id: number, ider: unknown, forslag?: unknown) {
  const j = JSON.stringify(laesIder(ider))
  if (!(await db.prepare('UPDATE sager SET aendret=? WHERE id=?').bind(nuIso(), id).run()).meta.changes) throw vaek()
  await db.batch([ind(db, id, j), ...samlet(db, forslag)])
}
export async function tagUdAfSag(db: D1Database, id: number, ider: unknown) { await db.prepare('DELETE FROM sag_fund WHERE sag_id=?1 AND fund_id IN(SELECT value FROM json_each(?2))').bind(id, JSON.stringify(laesIder(ider))).run() }

// ---------- Kontaktpersoner ----------

const laesKontakt = (k: KontaktInd) => { const n = kort(k?.navn, 120); if (!n) throw new Brugerfejl('Kontakten mangler et navn.'); return [n, kort(k.rolle, 200), kort(k.telefon, 60), kort(k.mail, 200)] }
export async function nyKontakt(db: D1Database, ejer: Ejer, k: KontaktInd): Promise<Kontakt> {
  const v = laesKontakt(k), e = laesEjer(ejer)
  const r = await db.prepare(`INSERT INTO kontaktpersoner(${e.kolonne},navn,rolle,telefon,mail) SELECT id,?2,?3,?4,?5 FROM ${e.tabel} WHERE id=?1 RETURNING id,navn,rolle,telefon,mail`).bind(e.id, ...v).first<Kontakt>()
  if (!r) throw e.tabel === 'sager' ? vaek() : new Brugerfejl('Fundet findes ikke længere.', 'findes_ikke', 404)
  return r
}
export async function retKontakt(db: D1Database, id: number, k: KontaktInd): Promise<Kontakt> {
  const r = await db.prepare('UPDATE kontaktpersoner SET navn=?2,rolle=?3,telefon=?4,mail=?5 WHERE id=?1 RETURNING id,navn,rolle,telefon,mail').bind(id, ...laesKontakt(k)).first<Kontakt>()
  if (!r) throw new Brugerfejl('Kontakten findes ikke længere.', 'findes_ikke', 404)
  return r
}
export const sletKontakt = (db: D1Database, id: number) => db.prepare('DELETE FROM kontaktpersoner WHERE id=?').bind(id).run()

// ---------- Statistik ----------

export async function hentStatistik(db: D1Database, dage: number): Promise<Statistik> {
  if (!STATISTIKDAGE.includes(dage)) throw new Brugerfejl('Vælg 7, 14 eller 30 dage.')
  const nu = new Date(), fra = iso(+nu - (dage + 1) * DAG)
  const [r, p, m, s] = await db.batch<R>([
    db.prepare(`SELECT f.id,f.registreret t,f.manuel,a.status,a.gemt,EXISTS(SELECT 1 FROM sag_fund x WHERE x.fund_id=f.id) sag FROM fund f JOIN arbejde a ON a.fund_id=f.id WHERE f.registreret>? ORDER BY f.registreret DESC LIMIT 5000`).bind(fra),
    db.prepare('SELECT id,navn FROM soegeprofiler ORDER BY sortering,id'),
    db.prepare(`SELECT m.fund_id fund,m.profil_id profil,m.ord FROM fund f JOIN fund_match m ON m.fund_id=f.id WHERE f.registreret>? AND f.manuel=0 LIMIT 20000`).bind(fra),
    db.prepare('SELECT oprettet t FROM sager WHERE oprettet>?').bind(fra),
  ])
  return optaelStatistik(dage, r.results.map((x): Talraekke => ({ id: x.id, tid: x.t, manuel: !!x.manuel, status: x.status, gemt: !!x.gemt, sag: !!x.sag })), p.results as any, m.results as any, s.results.map(x => x.t), nu)
}
