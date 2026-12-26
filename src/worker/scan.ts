import type { Grund, Ord, Personregel, ProfilFuld, Regelsaet, Scanplan, Trin, Vaegte } from '../faelles/typer'
import { goerKlar, PR_MINUT, soegeplan, vurder, type Klar } from '../faelles/regler'
import { STANDARDVAEGTE } from '../faelles/standard'
import { normaliser } from '../faelles/tekst'
import { naesteKl6 } from '../faelles/tid'
import { Bluesky, BskyFejl, erSatOp, type BskyEnv, type Hent, type Opslag } from './bluesky'
import { koerMoenstre } from './sager'
import { andel, hentForbrug, type Forbrug } from './taeldb'

type R = Record<string, any>
const iso = (ms: number) => new Date(ms).toISOString()
const SKRIV = 'INSERT INTO indstillinger VALUES(?,?) ON CONFLICT DO UPDATE SET vaerdi=excluded.vaerdi'
export const saet = (db: D1Database, k: string, v: string) => db.prepare(SKRIV).bind(k, v)
export const hentValg = async (db: D1Database, l: string[]): Promise<Record<string, string | undefined>> =>
  Object.fromEntries((await db.prepare('SELECT noegle,vaerdi FROM indstillinger WHERE noegle IN(SELECT value FROM json_each(?))').bind(JSON.stringify(l)).all<{ noegle: string; vaerdi: string }>()).results.map(x => [x.noegle, x.vaerdi]))

const ordFra = (r: R): Ord => ({ ord: r.ord, match: r.match, rolle: r.rolle ?? 'mindst_et', flertydigt: !!r.flertydigt, undtagelser: r.undtagelser ? JSON.parse(r.undtagelser) : [] })
export async function hentRegler(db: D1Database): Promise<Regelsaet> {
  const [p, o, pe, s, n] = await db.batch<R>([
    db.prepare('SELECT * FROM soegeprofiler ORDER BY sortering,id'), db.prepare('SELECT * FROM noegleord ORDER BY id'), db.prepare('SELECT * FROM personer ORDER BY id'), db.prepare('SELECT * FROM scoreregler ORDER BY id'),
    db.prepare(`SELECT vaerdi FROM indstillinger WHERE noegle='normal_svar'`),
  ])
  const vaegte = { ...STANDARDVAEGTE } as Vaegte
  for (const x of s.results) if (x.kategori === 'vaegt' && x.ord in vaegte) vaegte[x.ord as keyof Vaegte] = x.vaegt
  return {
    profiler: p.results.map((x): ProfilFuld => ({ id: x.id, navn: x.navn, beskrivelse: x.beskrivelse, farve: x.farve, aktiv: !!x.aktiv, erSted: !!x.er_sted, stederFra: JSON.parse(x.steder_fra), sprog: x.sprog === 'da' ? 'da' : 'alle', ord: o.results.filter(y => y.profil_id === x.id).map(ordFra) })),
    personer: pe.results.map((x): Personregel => ({ id: x.id, navn: x.navn, navneformer: x.navneformer ? JSON.parse(x.navneformer) : [], flertydigt: !!x.flertydigt, aktiv: !!x.aktiv, kommune: x.kommune, parti: x.parti })),
    signal: s.results.filter(x => x.kategori === 'signal').map(ordFra), institution: s.results.filter(x => x.kategori === 'institution').map(ordFra), vaegte, normalSvar: n.results[0] ? Number(n.results[0].vaerdi) : null,
  }
}
/** Reglerne huskes i instansen, til de ændres. Det sparer både CPU og læsninger */
let husket: { v: string; k: Klar } | null = null
async function klar(db: D1Database, version: string | undefined): Promise<Klar> {
  const v = version ?? '0'
  if (husket?.v !== v) husket = { v, k: goerKlar(await hentRegler(db)) }
  return husket.k
}

/** Kaldes, når profiler, personer eller relevans er ændret: ny søgeplan, og de seneste fund vurderes på ny */
export async function regelaendring(db: D1Database, omregn = true) {
  await db.batch([
    saet(db, 'regelversion', crypto.randomUUID()),
    ...(omregn ? [db.prepare(`INSERT INTO scanningskoe(opgave,noegle,naeste) VALUES('omregn','alle',?) ON CONFLICT DO UPDATE SET seneste_id=NULL,laast_til=NULL,naeste=excluded.naeste`).bind(iso(Date.now()))] : []),
  ])
  await synkroniserKoe(db)
}
export const laesPlan = (v?: string): Scanplan => (v === 'time' || v === 'dag' ? v : 'aldrig')
/** Hvornår en færdig søgning skal gentages automatisk */
export const naesteGang = (p: Scanplan, nu: number) => (p === 'time' ? iso(nu + TIME) : p === 'dag' ? iso(naesteKl6(nu)) : '9999-12-31T00:00:00.000Z')
export async function synkroniserKoe(db: D1Database) {
  const [r, v, k] = await Promise.all([hentRegler(db), hentValg(db, ['scan_plan']), db.prepare(`SELECT ekstern_id FROM overvaagede_konti WHERE tilstand='foelg'`).all<{ ekstern_id: string }>()])
  const plan = JSON.stringify([...soegeplan(r).map(o => ['ord', o.toLowerCase()]), ...k.results.map(x => ['konto', x.ekstern_id]), ['ryd', 'time']]), nu = Date.now()
  await db.batch([
    db.prepare(`DELETE FROM scanningskoe WHERE opgave IN('ord','konto') AND opgave||':'||noegle NOT IN(SELECT value->>0||':'||(value->>1) FROM json_each(?))`).bind(plan),
    db.prepare(`INSERT INTO scanningskoe(opgave,noegle,naeste) SELECT value->>0,value->>1,CASE value->>0 WHEN 'ryd' THEN ?2 ELSE ?3 END FROM json_each(?1) WHERE true ON CONFLICT DO NOTHING`).bind(plan, iso(nu), naesteGang(laesPlan(v.scan_plan), nu)),
  ])
}

const soegetekst = (o: Opslag) => normaliser([o.tekst, o.navn, o.handle, o.linkTitel].filter(Boolean).join('\n'))
const vurdertekst = (tekst: string | null, link: string | null, overskrift?: string | null) => [overskrift, tekst, link].filter(Boolean).join('\n')

function indsaet(db: D1Database, o: Opslag, v: ReturnType<typeof vurder>, nu: string): D1PreparedStatement[] {
  const w = `FROM fund f WHERE f.platform_id='bluesky' AND f.ekstern_id=?1`
  return [
    db.prepare(`INSERT OR IGNORE INTO fund(platform_id,ekstern_id,url,traad_url,afsender_id,afsender_navn,afsender_handle,afsender_url,tekst,soegetekst,billede_url,sprog,offentliggjort,registreret,svar,reaktioner,delinger,opdateret,score,score_forklaring,hoej_aktivitet,link_titel,link_url) VALUES('bluesky',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(o.uri, o.url, o.traadUrl, o.did, o.navn, o.handle, o.afsenderUrl, o.tekst, soegetekst(o), o.billede, o.sprog?.join(',') ?? null, o.tid, nu, o.svar, o.reaktioner, o.delinger, nu, v.score, JSON.stringify(v.forklaring), +v.hoejAktivitet, o.linkTitel, o.linkUrl),
    db.prepare(`INSERT OR IGNORE INTO arbejde(fund_id,aendret) SELECT f.id,?2 ${w}`).bind(o.uri, nu),
    ...(v.match.length ? [db.prepare(`INSERT OR IGNORE INTO fund_match SELECT f.id,j.value->>'profil',j.value->>'ord' FROM fund f,json_each(?2) j WHERE f.platform_id='bluesky' AND f.ekstern_id=?1`).bind(o.uri, JSON.stringify(v.match))] : []),
    ...(v.personer.length ? [db.prepare(`INSERT OR IGNORE INTO fund_person SELECT f.id,j.value FROM fund f,json_each(?2) j WHERE f.platform_id='bluesky' AND f.ekstern_id=?1`).bind(o.uri, JSON.stringify(v.personer))] : []),
  ]
}

const TIME = 36e5, DAG = 864e5
/** Reaktioner og slettede opslag. Nye fund ses efter hver time, ældre sjældnere */
async function opdater(db: D1Database, b: Bluesky, k: Klar, nu: number) {
  const r = await db.prepare(`SELECT id,ekstern_id,tekst,link_titel,sprog,offentliggjort,svar,reaktioner,delinger,mangler,afsender_id,(SELECT p.person_id FROM overvaagede_konti o JOIN person_profiler p ON p.id=o.person_profil_id WHERE o.ekstern_id=fund.afsender_id) forfatter FROM fund
    WHERE manuel=0 AND slettet_hos_kilden IS NULL AND platform_id='bluesky' AND ((afsender_id IS NULL AND opdateret IS NULL) OR opdateret<?1) AND (afsender_id IS NULL OR registreret>?2 OR (opdateret<?3 AND registreret>?4) OR opdateret<?5) ORDER BY opdateret LIMIT 25`)
    .bind(iso(nu - TIME), iso(nu - DAG), iso(nu - 6 * TIME), iso(nu - 3 * DAG), iso(nu - 7 * DAG)).all<R>()
  if (!r.results.length) return
  const fundet = new Map((await b.opslag(r.results.map(x => x.ekstern_id))).map(o => [o.uri, o])), t = iso(nu)
  await db.batch(r.results.flatMap(x => {
    const o = fundet.get(x.ekstern_id)
    if (!o) return x.mangler
      // Væk to gange i træk: tøm indholdet, men behold journalistens eget arbejde
      ? [db.prepare(`UPDATE fund SET tekst=NULL,overskrift=NULL,soegetekst='',afsender_navn=NULL,afsender_handle=NULL,afsender_id=NULL,afsender_url=NULL,billede_url=NULL,link_titel=NULL,link_url=NULL,traad_url=NULL,score=NULL,score_forklaring=NULL,hoej_aktivitet=0,slettet_hos_kilden=?2 WHERE id=?1`).bind(x.id, t), db.prepare('DELETE FROM aktivitet WHERE fund_id=?').bind(x.id)]
      : [db.prepare('UPDATE fund SET mangler=1,opdateret=?2 WHERE id=?1').bind(x.id, t)]
    // Lagt ind fra en sikkerhedskopi, hvor teksten ikke er med
    if (!x.afsender_id) return [
      db.prepare(`UPDATE fund SET afsender_id=?2,afsender_navn=?3,afsender_handle=?4,afsender_url=?5,tekst=?6,soegetekst=?7,billede_url=?8,sprog=?9,link_titel=?10,link_url=?11,traad_url=?12,svar=?13,reaktioner=?14,delinger=?15,mangler=0,opdateret=?16 WHERE id=?1`)
        .bind(x.id, o.did, o.navn, o.handle, o.afsenderUrl, o.tekst, soegetekst(o), o.billede, o.sprog?.join(',') ?? null, o.linkTitel, o.linkUrl, o.traadUrl, o.svar, o.reaktioner, o.delinger, t),
      ...skrivVurdering(db, x.id, vurder(k, { tekst: vurdertekst(o.tekst, o.linkTitel), tid: o.tid, svar: o.svar, reaktioner: o.reaktioner, delinger: o.delinger, manuel: false, sprog: o.sprog, forfatter: null }, new Date(nu))),
    ]
    if (o.svar === x.svar && o.reaktioner === x.reaktioner && o.delinger === x.delinger && !x.mangler) return [db.prepare('UPDATE fund SET opdateret=?2 WHERE id=?1').bind(x.id, t)]
    const v = vurder(k, { tekst: vurdertekst(x.tekst, x.link_titel), tid: x.offentliggjort, svar: o.svar, reaktioner: o.reaktioner, delinger: o.delinger, manuel: false, sprog: x.sprog?.split(',') ?? null, forfatter: x.forfatter }, new Date(nu))
    return [
      db.prepare('UPDATE fund SET svar=?2,reaktioner=?3,delinger=?4,score=?5,score_forklaring=?6,hoej_aktivitet=?7,traad_url=coalesce(traad_url,?8),mangler=0,opdateret=?9 WHERE id=?1').bind(x.id, o.svar, o.reaktioner, o.delinger, v.score, JSON.stringify(v.forklaring), +v.hoejAktivitet, o.traadUrl, t),
      db.prepare('INSERT OR IGNORE INTO aktivitet VALUES(?,?,?,?,?)').bind(x.id, t, o.svar, o.reaktioner, o.delinger),
    ]
  }))
}

const OMREGN = 15
/** Vurderer fund fra de seneste 90 dage på ny, nyeste først. Returnerer hvor mange der mangler */
export async function omregnTrin(db: D1Database, nu = Date.now()): Promise<number> {
  const opg = await db.prepare(`SELECT id,seneste_id FROM scanningskoe WHERE opgave='omregn'`).first<{ id: number; seneste_id: string | null }>()
  if (!opg) return 0
  const foer = opg.seneste_id ? Number(opg.seneste_id) : Number.MAX_SAFE_INTEGER
  const k = await klar(db, (await hentValg(db, ['regelversion'])).regelversion)
  const r = await db.prepare(`SELECT id,tekst,overskrift,link_titel,sprog,offentliggjort,svar,reaktioner,delinger,manuel,(SELECT p.person_id FROM overvaagede_konti o JOIN person_profiler p ON p.id=o.person_profil_id WHERE o.ekstern_id=fund.afsender_id) forfatter FROM fund WHERE id<? AND slettet_hos_kilden IS NULL AND (manuel=1 OR afsender_id IS NOT NULL) AND registreret>? ORDER BY id DESC LIMIT ${OMREGN}`).bind(foer, iso(nu - 90 * DAG)).all<R>()
  const st: D1PreparedStatement[] = []
  for (const x of r.results) {
    const v = vurder(k, { tekst: vurdertekst(x.tekst, x.link_titel, x.overskrift), tid: x.offentliggjort, svar: x.svar, reaktioner: x.reaktioner, delinger: x.delinger, manuel: !!x.manuel, sprog: x.sprog?.split(',') ?? null, forfatter: x.forfatter }, new Date(nu))
    st.push(...skrivVurdering(db, x.id, v))
  }
  const slut = r.results.length < OMREGN
  if (slut) st.push(saet(db, 'moenstre_venter', '1'))
  st.push(slut ? db.prepare('DELETE FROM scanningskoe WHERE id=? AND seneste_id IS ?').bind(opg.id, opg.seneste_id) : db.prepare('UPDATE scanningskoe SET seneste_id=? WHERE id=? AND seneste_id IS ?').bind(String(r.results.at(-1)!.id), opg.id, opg.seneste_id))
  await db.batch(st)
  return slut ? 0 : (await db.prepare('SELECT count(*) n FROM fund WHERE id<? AND registreret>?').bind(r.results.at(-1)!.id, iso(nu - 90 * DAG)).first<number>('n')) ?? 0
}
export function skrivVurdering(db: D1Database, id: number, v: { match: unknown[]; personer: number[]; score: number | null; forklaring: Grund[]; hoejAktivitet: boolean }): D1PreparedStatement[] {
  return [
    db.prepare('UPDATE fund SET score=?2,score_forklaring=?3,hoej_aktivitet=?4 WHERE id=?1').bind(id, v.score, v.score === null ? null : JSON.stringify(v.forklaring), +v.hoejAktivitet),
    db.prepare('DELETE FROM fund_match WHERE fund_id=?').bind(id), db.prepare('DELETE FROM fund_person WHERE fund_id=?').bind(id),
    ...(v.match.length ? [db.prepare(`INSERT OR IGNORE INTO fund_match SELECT ?1,value->>'profil',value->>'ord' FROM json_each(?2)`).bind(id, JSON.stringify(v.match))] : []),
    ...(v.personer.length ? [db.prepare('INSERT OR IGNORE INTO fund_person SELECT ?1,value FROM json_each(?2)').bind(id, JSON.stringify(v.personer))] : []),
  ]
}
/** Vurderer ét manuelt gemt opslag med det samme */
export async function vurderFund(db: D1Database, id: number, tekst: string, tid: string | null) {
  const k = await klar(db, (await hentValg(db, ['regelversion'])).regelversion)
  await db.batch(skrivVurdering(db, id, vurder(k, { tekst, tid, svar: null, reaktioner: null, delinger: null, manuel: true }, new Date())))
}

/** Hver time: ryd op, og find ud af, hvor mange svar der er normalt */
export async function ryd(db: D1Database, nu = Date.now()) {
  const v = await hentValg(db, ['ryd_irrelevant', 'ryd_laest']), ir = Number(v.ryd_irrelevant) || 30, la = Number(v.ryd_laest) || 90
  const l = await db.prepare(`SELECT f.id,f.platform_id,f.ekstern_id FROM fund f JOIN arbejde a ON a.fund_id=f.id WHERE f.manuel=0 AND f.registreret<?1 AND a.gemt=0 AND a.opfoelgning IS NULL
    AND ((a.status='irrelevant' AND a.aendret<?1) OR (a.status IN('ulaest','laest') AND f.registreret<?2))
    AND NOT EXISTS(SELECT 1 FROM noter n WHERE n.fund_id=f.id) AND NOT EXISTS(SELECT 1 FROM fund_tags t WHERE t.fund_id=f.id) AND NOT EXISTS(SELECT 1 FROM sag_fund s WHERE s.fund_id=f.id) AND NOT EXISTS(SELECT 1 FROM kontaktpersoner k WHERE k.fund_id=f.id) ORDER BY f.registreret LIMIT 100`).bind(iso(nu - ir * DAG), iso(nu - la * DAG)).all<{ id: number }>()
  const n = await db.prepare('SELECT count(*) n FROM fund WHERE manuel=0 AND registreret>?').bind(iso(nu - 30 * DAG)).first<number>('n') ?? 0
  const median = n >= 30 ? await db.prepare('SELECT svar FROM fund WHERE manuel=0 AND registreret>? ORDER BY svar LIMIT 1 OFFSET ?').bind(iso(nu - 30 * DAG), n >> 1).first<number>('svar') : null
  const st = [
    db.prepare(`DELETE FROM sagsforslag WHERE coalesce(aendret,oprettet)<?`).bind(iso(nu - 30 * DAG)), db.prepare('DELETE FROM scanningslog WHERE start<?').bind(iso(nu - 14 * DAG)), db.prepare('DELETE FROM aktivitet WHERE maalt<?').bind(iso(nu - 30 * DAG)),
    db.prepare('DELETE FROM huskede_id WHERE slettet<?').bind(iso(nu - 180 * DAG)), db.prepare('DELETE FROM kvoteforbrug WHERE dag<?').bind(iso(nu - 60 * DAG).slice(0, 10)),
    ...(l.results.length ? sletFund(db, l.results.map(x => x.id)) : []),
  ]
  if (median !== null) {
    const g = (await hentValg(db, ['normal_svar'])).normal_svar
    // Mindst 1, så "fire gange det normale" giver mening
    if (g !== String(Math.max(1, median))) st.push(saet(db, 'normal_svar', String(Math.max(1, median))), saet(db, 'regelversion', crypto.randomUUID()))
  }
  await db.batch(st)
}
/** Sletter for altid. ID'et huskes, så et Bluesky-opslag ikke dukker op igen ved næste scanning */
export function sletFund(db: D1Database, ider: number[]): D1PreparedStatement[] {
  const j = JSON.stringify(ider)
  return [
    db.prepare(`INSERT OR REPLACE INTO huskede_id SELECT platform_id,ekstern_id,?2 FROM fund WHERE manuel=0 AND id IN(SELECT value FROM json_each(?1))`).bind(j, iso(Date.now())),
    db.prepare('DELETE FROM fund WHERE id IN(SELECT value FROM json_each(?))').bind(j),
    db.prepare('DELETE FROM tags WHERE id NOT IN(SELECT tag_id FROM fund_tags)'),
  ]
}

interface Opgave { id: number; opgave: string; noegle: string; forsoeg: number; seneste_id: string | null; til: string | null; top: string | null; sider: number }
const tag = async (db: D1Database, typer: string, antal: number, nu: number) => (await db.prepare(`UPDATE scanningskoe SET laast_til=?2,forsoeg=forsoeg+1 WHERE id IN(SELECT id FROM scanningskoe WHERE opgave IN(${typer}) AND naeste<=?1 AND (laast_til IS NULL OR laast_til<?1) ORDER BY naeste,id LIMIT ${antal}) RETURNING id,opgave,noegle,forsoeg,seneste_id,til,top,sider`).bind(iso(nu), iso(nu + 2 * 6e4)).all<Opgave>()).results
const VENT = [1, 5, 15]
/** Så mange opslag vurderes højst pr. trin. Resten tages i det næste, så CPU-tiden holder sig under 10 ms */
const MAKS_OPSLAG = 30
/** Bremse mod et ord, der rammer alt. Rækker til omkring 500 opslag pr. ord pr. runde */
const MAKS_SIDER = 20

/**
 * Ét lille trin. Køres af Cron hvert minut og af "Scan nu".
 * Opgaverne låses, så en afbrudt kørsel hverken taber eller fordobler noget: låsen udløber, og databasen afviser dubletter.
 */
export async function koer(env: BskyEnv, db: D1Database, f: Forbrug, { nu = Date.now(), hent, manuel = false }: { nu?: number; hent?: Hent; manuel?: boolean } = {}): Promise<Trin> {
  const satOp = erSatOp(env)
  const v = await hentValg(db, ['regelversion', 'bluesky_pause', 'bluesky_venter', 'bluesky_fejl', 'koe_klar', 'scan_plan', 'moenstre_venter']), plan = laesPlan(v.scan_plan)
  if (!v.koe_klar) await db.batch([saet(db, 'koe_klar', '1')]).then(() => synkroniserKoe(db))
  if (!manuel) {
    if ((await tag(db, `'ryd'`, 1, nu)).length) { await ryd(db, nu); await db.prepare(`UPDATE scanningskoe SET naeste=?,laast_til=NULL,forsoeg=0 WHERE opgave='ryd'`).bind(iso(nu + TIME)).run(); return { tilbage: 0, nye: 0, fejl: null } }
    if ((await tag(db, `'omregn'`, 1, nu)).length) { await omregnTrin(db, nu); await db.prepare(`UPDATE scanningskoe SET laast_til=NULL WHERE opgave='omregn'`).run(); return { tilbage: 0, nye: 0, fejl: null } }
  }
  // Mulige historier findes, når der er ro på, så et trin aldrig både søger og leder efter mønstre
  if (!manuel && v.moenstre_venter === '1') {
    const venter = satOp && v.bluesky_pause !== '1' && (await db.prepare(`SELECT EXISTS(SELECT 1 FROM scanningskoe WHERE (opgave IN('ord','konto') AND naeste<=?) OR opgave='omregn') n`).bind(iso(nu)).first<number>('n'))
    if (!venter) { await koerMoenstre(db, nu); return { tilbage: 0, nye: 0, fejl: null } }
  }
  const nej = (fejl: string | null) => ({ tilbage: 0, nye: 0, fejl })
  if (!satOp) return nej('Bluesky er ikke sat op endnu.')
  if (v.bluesky_pause === '1') return nej('Scanningen er sat på pause.')
  if (v.bluesky_venter && v.bluesky_venter > iso(nu)) return nej('Bluesky har bedt om en pause.')
  if (andel(await hentForbrug(db)) >= .95) return nej('Dagens gratis forbrug er næsten brugt op. Scanningen fortsætter i nat.')

  const taget = await tag(db, `'ord','konto'`, PR_MINUT, nu), opg = taget.filter(o => o.forsoeg <= 8)
  // En opgave, der bliver ved med at gå galt, må ikke spærre for resten
  if (opg.length < taget.length) await db.prepare('UPDATE scanningskoe SET laast_til=NULL,forsoeg=0,naeste=? WHERE forsoeg>8').bind(plan === 'aldrig' ? naesteGang(plan, nu) : iso(nu + TIME)).run()
  // Uden automatisk søgning rører baggrundsjobbet kun Bluesky for at gøre en påbegyndt scanning færdig
  if (!manuel && plan === 'aldrig' && !taget.length) return nej(null)
  const b = new Bluesky(env, db, hent), k = await klar(db, v.regelversion)
  const svar = await Promise.all(opg.map(async o => {
    // Lidt overlap, fordi Bluesky kan være et øjeblik om at registrere et opslag
    // Første gang tre dage, siden fra sidst, dog højst 30 dage
    const siden = iso(o.seneste_id ? Math.max(nu - 30 * DAG, Date.parse(o.seneste_id) - 15 * 6e4) : nu - 3 * DAG)
    try {
      const { l, fuld } = o.opgave === 'ord' ? await b.soeg(o.noegle, siden, o.til) : { l: await b.konto(o.noegle), fuld: false }
      return { o, l: l.filter(x => x.tid >= siden && (!o.til || x.tid < o.til)), fuld, e: null, siden }
    } catch (e) { if (!(e instanceof BskyFejl)) throw e; return { o, l: [] as Opslag[], fuld: false, e, siden } }
  }))
  // Nyeste først. Det, der ikke er plads til i dette trin, hentes igen i det næste
  const tider = svar.flatMap(s => s.l.map(x => x.tid)).sort().reverse(), loft = tider[MAKS_OPSLAG - 1] ?? ''
  const flere = new Set(svar.filter(s => s.o.sider < MAKS_SIDER && s.l.length && (s.fuld || s.l.some(x => x.tid < loft))).map(s => s.o.id))
  for (const s of svar) s.l = s.l.filter(x => x.tid >= loft)
  const fejl = svar.map(s => s.e).find(Boolean) ?? null, unikke = new Map(svar.flatMap(s => s.l.map(x => [x.uri, x] as const)))
  let nye = 0
  const st: D1PreparedStatement[] = [], t = iso(nu)
  if (unikke.size) {
    const uris = JSON.stringify([...unikke.keys()])
    const [kendt, konti] = await db.batch<R>([
      db.prepare(`SELECT ekstern_id e FROM fund WHERE platform_id='bluesky' AND ekstern_id IN(SELECT value FROM json_each(?1)) UNION ALL SELECT ekstern_id FROM huskede_id WHERE platform_id='bluesky' AND ekstern_id IN(SELECT value FROM json_each(?1))`).bind(uris),
      db.prepare(`SELECT o.ekstern_id e,o.tilstand,o.kun_match,p.person_id FROM overvaagede_konti o LEFT JOIN person_profiler p ON p.id=o.person_profil_id`),
    ])
    for (const x of kendt.results) unikke.delete(x.e)
    const ko = new Map(konti.results.map(x => [x.e, x]))
    for (const o of unikke.values()) {
      const c = ko.get(o.did)
      if (c?.tilstand === 'ignorer') continue
      const u = vurder(k, { tekst: vurdertekst(o.tekst, o.linkTitel), tid: o.tid, svar: o.svar, reaktioner: o.reaktioner, delinger: o.delinger, manuel: false, sprog: o.sprog, forfatter: c?.person_id ?? null }, new Date(nu))
      const omtalt = u.personer.some(p => p !== c?.person_id)
      // En fulgt profil med "kun det, der matcher" skal ramme en søgeprofil. At være afsender er ikke nok
      if (!u.match.length && !omtalt && !(c?.tilstand === 'foelg' && !c.kun_match)) continue
      st.push(...indsaet(db, o, u, t)); nye++
    }
  }
  for (const { o, l, e, siden } of svar) {
    if (e) st.push(db.prepare('UPDATE scanningskoe SET laast_til=NULL,naeste=? WHERE id=?').bind(e.kode === 'graense' ? e.venterTil! : iso(nu + VENT[Math.min(o.forsoeg, VENT.length) - 1] * 6e4), o.id))
    else {
      // Blev en opdelt søgning først færdig længe efter, tages det nyeste med det samme
      const top = l.reduce((m, x) => (x.tid > m ? x.tid : m), o.top ?? ''), bund = l.reduce((m, x) => (x.tid < m ? x.tid : m), o.til ?? '9999')
      st.push(flere.has(o.id)
        // Et millisekund ekstra, så to opslag fra samme øjeblik begge kommer med
        ? db.prepare('UPDATE scanningskoe SET laast_til=NULL,forsoeg=0,naeste=?,til=?,top=?,sider=sider+1 WHERE id=?').bind(t, bund === '9999' ? null : l.length ? iso(Date.parse(bund) + 1) : bund, top || null, o.id)
        : db.prepare('UPDATE scanningskoe SET laast_til=NULL,forsoeg=0,naeste=?,til=NULL,top=NULL,sider=0,seneste_id=? WHERE id=?').bind(o.top && o.top < iso(nu - 2 * TIME) ? t : naesteGang(plan, nu), [top, o.seneste_id ?? ''].sort()[1] || siden, o.id))
    }
  }
  if (opg.length && svar.some(s => !s.e)) st.push(saet(db, 'seneste_scanning', t), ...(v.moenstre_venter === '1' ? [] : [saet(db, 'moenstre_venter', '1')]))
  if (fejl?.kode === 'graense') st.push(saet(db, 'bluesky_venter', fejl.venterTil!))
  // Forkert login prøves kun igen hver halve time, så kontoen ikke bliver låst
  if (fejl?.kode === 'login') st.push(saet(db, 'bluesky_venter', iso(nu + 30 * 6e4)))
  const besked = fejl?.message ?? ''
  if (opg.length && besked !== (v.bluesky_fejl ?? '')) st.push(saet(db, 'bluesky_fejl', besked))
  if (nye || (fejl && besked !== v.bluesky_fejl)) st.push(db.prepare('INSERT INTO scanningslog(start,resultat,soegninger,nye,fejl) VALUES(?,?,?,?,?)').bind(t, fejl ? 'fejl' : 'ok', opg.length, nye, besked || null))
  if (st.length) await db.batch(st)
  // Nye tal for kendte fund følger søgningen: med Scan nu, når der ikke søges automatisk
  if (manuel === (plan === 'aldrig') && !fejl) try { await opdater(db, b, k, nu) } catch (e) { if (!(e instanceof BskyFejl)) throw e }
  f.kald += b.kald
  const tilbage = manuel ? (await db.prepare(`SELECT count(*) n FROM scanningskoe WHERE opgave IN('ord','konto') AND naeste<=? AND laast_til IS NULL`).bind(iso(nu)).first<number>('n')) ?? 0 : 0
  return { tilbage: fejl && fejl.kode !== 'midlertidig' && fejl.kode !== 'format' ? 0 : tilbage, nye, fejl: besked || null }
}
