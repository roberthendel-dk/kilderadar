import { Brugerfejl, type Integration, type Ord, type ProfilInd, type ProfilFuld, type Proeve, type Relevans, type Vaegte } from '../faelles/typer'
import { laesOrd, rundetid, soegeplan } from '../faelles/regler'
import { titel } from '../faelles/tekst'
import { STANDARDINSTITUTION, STANDARDSIGNAL, STANDARDVAEGTE } from '../faelles/standard'
import { Bluesky, BskyFejl, erSatOp, type BskyEnv, type Hent } from './bluesky'
import { hentRegler, hentValg, regelaendring, saet, laesPlan, naesteGang } from './scan'
import { GRAENSER, hentForbrug, type Forbrug } from './taeldb'

const kort = (s: unknown, n: number) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, n) : null)
const ROLLER = ['mindst_et', 'ogsaa', 'stoette', 'ikke']
function laesOrdliste(l: unknown, maks = 150): Ord[] {
  if (!Array.isArray(l) || l.length > maks) throw new Brugerfejl(`Der er plads til ${maks} ord.`)
  const set = new Set<string>()
  return l.flatMap((o: Ord) => {
    const x = laesOrd(String(o?.ord ?? '') + (o?.match === 'starter_med' ? '*' : ''))
    if (!x || !ROLLER.includes(o.rolle)) throw new Brugerfejl(`"${String(o?.ord ?? '').slice(0, 40)}" kan ikke bruges som søgeord.`)
    const k = [o.rolle, x.ord.toLowerCase(), x.match].join('|'); if (set.has(k)) return []
    set.add(k); return [{ ...x, rolle: o.rolle, flertydigt: !!o.flertydigt, undtagelser: Array.isArray(o.undtagelser) ? o.undtagelser.map(u => String(u).trim().slice(0, 60)).filter(Boolean).slice(0, 20) : [] }]
  })
}
export const hentProfiler = async (db: D1Database): Promise<ProfilFuld[]> => (await hentRegler(db)).profiler

/** De seneste tekster, så "Prøv profilen" kan køre i browseren uden at bruge kvote */
export async function hentProeve(db: D1Database): Promise<Proeve[]> {
  const r = await db.prepare(`SELECT id,overskrift,tekst,link_titel,offentliggjort,sprog,manuel FROM fund WHERE slettet_hos_kilden IS NULL AND (tekst IS NOT NULL OR overskrift IS NOT NULL) ORDER BY registreret DESC LIMIT 200`).all<any>()
  return r.results.map(f => ({ id: f.id, titel: titel(f), tekst: [f.overskrift, f.tekst, f.link_titel].filter(Boolean).join('\n'), tid: f.offentliggjort, sprog: f.sprog?.split(',') ?? null, manuel: !!f.manuel }))
}
export async function gemProfil(db: D1Database, id: number | null, p: ProfilInd): Promise<number> {
  const navn = kort(p?.navn, 60); if (!navn) throw new Brugerfejl('Profilen mangler et navn.')
  const ord = laesOrdliste(p.ord); if (!ord.some(o => o.rolle === 'mindst_et')) throw new Brugerfejl('Skriv mindst ét ord under "Mindst ét af".')
  const andre = await hentProfiler(db), steder = p.erSted ? [] : (Array.isArray(p.stederFra) ? p.stederFra : []).filter(s => s !== id && andre.some(a => a.id === s && a.erSted))
  const brugt = id && !p.erSted ? andre.find(a => a.stederFra.includes(id!)) : null
  if (brugt) throw new Brugerfejl(`Profilen bruges som område i "${brugt.navn}" og skal derfor bestå af steder.`)
  const v = [navn, kort(p.beskrivelse, 300), /^#[0-9a-f]{6}$/i.test(p.farve) ? p.farve : '#7353E8', p.aktiv === false ? 0 : 1, p.erSted ? 1 : 0, JSON.stringify(steder), p.sprog === 'alle' ? 'alle' : 'da']
  if (id !== null && !(await db.prepare('UPDATE soegeprofiler SET navn=?,beskrivelse=?,farve=?,aktiv=?,er_sted=?,steder_fra=?,sprog=? WHERE id=?').bind(...v, id).run()).meta.changes) throw new Brugerfejl('Profilen findes ikke længere.', 'findes_ikke', 404)
  id ??= (await db.prepare('INSERT INTO soegeprofiler(navn,beskrivelse,farve,aktiv,er_sted,steder_fra,sprog,sortering) VALUES(?,?,?,?,?,?,?,(SELECT coalesce(max(sortering),0)+1 FROM soegeprofiler)) RETURNING id').bind(...v).first<number>('id'))!
  await db.batch([
    db.prepare('DELETE FROM noegleord WHERE profil_id=?').bind(id),
    db.prepare(`INSERT INTO noegleord(profil_id,ord,rolle,match,flertydigt,undtagelser) SELECT ?1,value->>'ord',value->>'rolle',value->>'match',CASE WHEN value->>'flertydigt' THEN 1 ELSE 0 END,value->'undtagelser' FROM json_each(?2)`).bind(id, JSON.stringify(ord)),
  ])
  await regelaendring(db); return id
}
export async function sletProfil(db: D1Database, id: number) {
  const andre = (await hentProfiler(db)).filter(p => p.stederFra.includes(id))
  await db.batch([db.prepare('DELETE FROM soegeprofiler WHERE id=?').bind(id), ...andre.map(p => db.prepare('UPDATE soegeprofiler SET steder_fra=?,aktiv=CASE WHEN ?2=0 THEN 0 ELSE aktiv END WHERE id=?3').bind(JSON.stringify(p.stederFra.filter(x => x !== id)), p.stederFra.length - 1, p.id))])
  await regelaendring(db)
}

export async function hentRelevans(db: D1Database): Promise<Relevans> { const { vaegte, signal, institution } = await hentRegler(db); return { vaegte, signal, institution } }
export async function gemRelevans(db: D1Database, r: Relevans | { nulstil: true }): Promise<Relevans> {
  const n: Relevans = 'nulstil' in r ? { vaegte: STANDARDVAEGTE, signal: STANDARDSIGNAL, institution: STANDARDINSTITUTION } : r
  const v = Object.fromEntries(Object.keys(STANDARDVAEGTE).map(k => { const x = n.vaegte?.[k as keyof Vaegte]; if (!Number.isInteger(x) || x < 0 || x > 100) throw new Brugerfejl('Hver vægt skal være et helt tal fra 0 til 100.'); return [k, x] })) as unknown as Vaegte
  if (!Object.values(v).some(Boolean)) throw new Brugerfejl('Mindst én vægt skal være over 0.')
  const l = [...laesOrdliste(n.signal).map(o => ({ k: 'signal', ...o })), ...laesOrdliste(n.institution).map(o => ({ k: 'institution', ...o }))]
  await db.batch([
    db.prepare('DELETE FROM scoreregler'),
    db.prepare(`INSERT INTO scoreregler(kategori,ord,match,undtagelser) SELECT value->>'k',value->>'ord',value->>'match',value->'undtagelser' FROM json_each(?)`).bind(JSON.stringify(l)),
    db.prepare(`INSERT INTO scoreregler(kategori,ord,vaegt) SELECT 'vaegt',key,value FROM json_each(?)`).bind(JSON.stringify(v)),
  ])
  await regelaendring(db); return hentRelevans(db)
}

export async function hentIntegration(env: BskyEnv, db: D1Database): Promise<Integration> {
  const [v, f, r, [log, ign, koe]] = await Promise.all([
    hentValg(db, ['bluesky_pause', 'bluesky_venter', 'bluesky_fejl', 'seneste_scanning', 'bluesky_session', 'scan_plan', 'ryd_irrelevant', 'ryd_laest']), hentForbrug(db), hentRegler(db),
    db.batch<any>([
      db.prepare('SELECT id,start tid,resultat,soegninger,nye,fejl FROM scanningslog ORDER BY id DESC LIMIT 20'), db.prepare(`SELECT id,coalesce(navn,ekstern_id) navn FROM overvaagede_konti WHERE tilstand='ignorer' ORDER BY id DESC`),
      db.prepare(`SELECT opgave,naeste FROM scanningskoe WHERE opgave IN('ord','konto')`),
    ]),
  ])
  const konti = koe.results.filter(x => x.opgave === 'konto'), antal = soegeplan(r).length + konti.length, nu = new Date().toISOString()
  return {
    satOp: erSatOp(env), paaPause: v.bluesky_pause === '1', konto: v.bluesky_session ? JSON.parse(v.bluesky_session).konto : null, fejl: v.bluesky_fejl || null, venterTil: v.bluesky_venter && v.bluesky_venter > nu ? v.bluesky_venter : null, seneste: v.seneste_scanning ?? null,
    opgaver: antal, plan: laesPlan(v.scan_plan), rundetid: rundetid(antal), igang: koe.results.filter(x => x.naeste <= nu).length,
    forbrug: [{ navn: 'Skrevne rækker', antal: f.skrevet ?? 0, graense: GRAENSER.skrevet }, { navn: 'Læste rækker', antal: f.laest ?? 0, graense: GRAENSER.laest }, { navn: 'Kald til appen', antal: f.worker ?? 0, graense: GRAENSER.worker }, { navn: 'Kald til Bluesky', antal: f.bluesky ?? 0, graense: null }],
    log: log.results, ignorerede: ign.results, oprydning: { irrelevant: Number(v.ryd_irrelevant) || 30, laest: Number(v.ryd_laest) || 90 },
  }
}
export async function gemIntegration(db: D1Database, b: any) {
  const st: D1PreparedStatement[] = []
  if (typeof b.paaPause === 'boolean') st.push(saet(db, 'bluesky_pause', b.paaPause ? '1' : '0'))
  if (b.plan !== undefined) {
    if (!['dag', 'time', 'aldrig'].includes(b.plan)) throw new Brugerfejl('Vælg, hvornår der skal søges.')
    st.push(saet(db, 'scan_plan', b.plan), db.prepare(`UPDATE scanningskoe SET naeste=?,til=NULL,top=NULL,sider=0 WHERE opgave IN('ord','konto')`).bind(naesteGang(b.plan, Date.now())))
  }
  for (const [k, n] of [['irrelevant', 'ryd_irrelevant'], ['laest', 'ryd_laest']] as const) if (b.oprydning?.[k] !== undefined) {
    const x = b.oprydning[k]; if (!Number.isInteger(x) || x < 7 || x > 730) throw new Brugerfejl('Vælg mellem 7 og 730 dage.')
    st.push(saet(db, n, String(x)))
  }
  if (!st.length) throw new Brugerfejl('Der er ikke noget at ændre.')
  await db.batch(st)
}
export async function testBluesky(env: BskyEnv, db: D1Database, f: Forbrug, hent?: Hent): Promise<{ konto: string; antal: number }> {
  if (!erSatOp(env)) throw new Brugerfejl('Bluesky er ikke sat op endnu.', 'ikke_sat_op', 409)
  const b = new Bluesky(env, db, hent)
  try {
    const { l } = await b.soeg('Danmark', new Date(Date.now() - 7 * 864e5).toISOString()), konto = await b.kontonavn()
    await db.batch([saet(db, 'bluesky_fejl', ''), saet(db, 'bluesky_venter', '')]); return { konto, antal: l.length }
  } catch (e) {
    if (!(e instanceof BskyFejl)) throw e
    await saet(db, 'bluesky_fejl', e.message).run(); throw new Brugerfejl(e.message, 'bluesky', 502)
  } finally { f.kald += b.kald }
}
const PAUSE_MIN = 5
/** Lægger alle søgninger forrest i køen. Browseren kører dem derefter i små trin */
export async function startScan(env: BskyEnv, db: D1Database): Promise<{ antal: number }> {
  if (!erSatOp(env)) throw new Brugerfejl('Bluesky er ikke sat op endnu.', 'ikke_sat_op', 409)
  const v = await hentValg(db, ['bluesky_pause', 'scan_start', 'koe_klar']), nu = Date.now()
  if (v.bluesky_pause === '1') throw new Brugerfejl('Scanningen er sat på pause. Start den igen under Integrationer.', 'pause', 409)
  const vent = v.scan_start ? PAUSE_MIN * 6e4 - (nu - Date.parse(v.scan_start)) : 0
  if (vent > 0) throw new Brugerfejl(`Der er lige scannet. Prøv igen om ${Math.ceil(vent / 6e4) === 1 ? '1 minut' : Math.ceil(vent / 6e4) + ' minutter'}.`, 'vent', 429)
  if (!v.koe_klar) await regelaendring(db, false)
  const t = new Date(nu).toISOString()
  const r = await db.batch([db.prepare(`UPDATE scanningskoe SET naeste=?1 WHERE opgave IN('ord','konto') AND naeste>?1`).bind(t), saet(db, 'scan_start', t), saet(db, 'koe_klar', '1'), db.prepare(`SELECT count(*) n FROM scanningskoe WHERE opgave IN('ord','konto')`)])
  return { antal: (r[3].results[0] as any).n }
}
export async function ignorer(db: D1Database, fund: number) {
  const f = await db.prepare('SELECT afsender_id,afsender_navn,afsender_handle FROM fund WHERE id=?').bind(fund).first<any>()
  if (!f?.afsender_id) throw new Brugerfejl('Afsenderen kan ikke ignoreres.')
  await db.prepare(`INSERT INTO overvaagede_konti(ekstern_id,navn,tilstand) VALUES(?,?,'ignorer') ON CONFLICT DO UPDATE SET tilstand='ignorer',navn=excluded.navn`).bind(f.afsender_id, `${f.afsender_navn} (${f.afsender_handle})`).run()
  await regelaendring(db, false)
}
export async function fjernIgnorer(db: D1Database, id: number) { await db.prepare(`DELETE FROM overvaagede_konti WHERE id=? AND tilstand='ignorer'`).bind(id).run() }

/** Kobler personernes Bluesky-profiler til scanningen */
export async function saetFoelg(env: BskyEnv, db: D1Database, f: Forbrug, person: number, valg: Record<string, unknown>, hent?: Hent) {
  const l = await db.prepare(`SELECT id,url FROM person_profiler WHERE person_id=? AND platform_id='bluesky'`).bind(person).all<{ id: number; url: string }>()
  const b = new Bluesky(env, db, hent)
  for (const p of l.results) {
    const v = valg[p.url]
    if (v === undefined) continue
    if (v !== 'match' && v !== 'alt') { await db.prepare(`DELETE FROM overvaagede_konti WHERE person_profil_id=? AND tilstand='foelg'`).bind(p.id).run(); continue }
    const navn = /\/profile\/([^/?#]+)/.exec(p.url)?.[1]
    if (!navn) throw new Brugerfejl('Linket til Bluesky-profilen kan ikke læses.')
    const findes = await db.prepare('SELECT ekstern_id FROM overvaagede_konti WHERE person_profil_id=?').bind(p.id).first<string>('ekstern_id')
    let did = findes
    if (!did) {
      if (!erSatOp(env)) throw new Brugerfejl('Sæt Bluesky op under Integrationer, før du følger profiler.', 'ikke_sat_op', 409)
      try { did = await b.did(decodeURIComponent(navn)) } catch (e) { if (e instanceof BskyFejl) throw new Brugerfejl(e.kode === 'format' ? 'Bluesky kender ikke den profil. Tjek linket.' : e.message, 'bluesky', 502); throw e } finally { f.kald += b.kald; b.kald = 0 }
    }
    await db.prepare(`INSERT INTO overvaagede_konti(ekstern_id,person_profil_id,navn,kun_match,tilstand) VALUES(?,?,?,?,'foelg') ON CONFLICT DO UPDATE SET person_profil_id=excluded.person_profil_id,kun_match=excluded.kun_match,tilstand='foelg'`).bind(did, p.id, navn, v === 'match' ? 1 : 0).run()
  }
}
