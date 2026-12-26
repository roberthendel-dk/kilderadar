import { Brugerfejl, type Kilde, type KildeInd, type Kildeside, type Person, type PersonInd, type Platform, type PlatformInd, type Resultat } from '../faelles/typer'
import { laesLink } from '../faelles/link'
import { laesPlatform } from '../faelles/platforme'
import { naesteDag } from '../faelles/runde'
import { dag, dagStart } from '../faelles/tid'

type R = Record<string, any>
const kort = (s: unknown, n: number) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, n) : null)
const heltal = (x: unknown, min: number, maks: number, std: number) => (Number.isInteger(x) && (x as number) >= min && (x as number) <= maks ? (x as number) : std)
const egne = (db: D1Database) => db.prepare('SELECT id,vaert FROM platforme WHERE egen=1').all<{ id: string; vaert: string | null }>().then(r => r.results)

export async function hentPlatforme(db: D1Database): Promise<Platform[]> {
  const r = await db.prepare(`SELECT p.id,p.navn,p.farve,p.soegeskabelon,p.vaert,p.egen,(SELECT json_group_array(json_object('id',t.id,'navn',t.navn)) FROM (SELECT * FROM kildetyper WHERE platform_id=p.id ORDER BY id) t) typer FROM platforme p ORDER BY p.sortering,p.navn`).all<R>()
  return r.results.map(p => ({ ...p, egen: !!p.egen, typer: JSON.parse(p.typer) }) as Platform)
}
export async function hentKilder(db: D1Database, nu = new Date()): Promise<Kildeside> {
  const [r, platforme] = await Promise.all([
    db.prepare(`SELECT k.*,t.navn type,t.platform_id,
      (SELECT max(tidspunkt) FROM gennemgange g WHERE g.kilde_id=k.id AND g.resultat='gennemgaaet') sidst,
      (SELECT resultat FROM gennemgange g WHERE g.kilde_id=k.id AND g.tidspunkt>=? ORDER BY g.id DESC LIMIT 1) idag
      FROM manuelle_kilder k JOIN kildetyper t ON t.id=k.kildetype_id ORDER BY k.navn COLLATE NOCASE`).bind(dagStart(dag(nu))).all<R>(),
    hentPlatforme(db),
  ])
  return { platforme, kilder: r.results.map((k): Kilde => ({ id: k.id, navn: k.navn, url: k.url, platform: k.platform_id, typeId: k.kildetype_id, type: k.type, omraade: k.omraade, kategori: k.kategori, prioritet: k.prioritet, hyppighed: k.hyppighed_dage, medlemmer: k.medlemmer, noter: k.noter, aktiv: !!k.aktiv, personProfilId: k.person_profil_id, naeste: k.naeste, sidst: k.sidst, idag: k.idag })) }
}

function laesKilde(k: KildeInd, e: { id: string; vaert: string | null }[]) {
  const navn = kort(k?.navn, 200)
  if (!navn) throw new Brugerfejl('Kilden mangler et navn.')
  if (!Number.isSafeInteger(k.typeId)) throw new Brugerfejl('Vælg en kildetype.')
  return [k.typeId, navn, laesLink(String(k.url ?? ''), e).url, kort(k.omraade, 80), kort(k.kategori, 80), heltal(k.prioritet, 1, 3, 2), heltal(k.medlemmer, 0, 1e9, -1) < 0 ? null : k.medlemmer!, heltal(k.hyppighed, 0, 365, 1), kort(k.noter, 5000), k.aktiv === false ? 0 : 1]
}
const FELTER = ['kildetype_id', 'navn', 'url', 'omraade', 'kategori', 'prioritet', 'medlemmer', 'hyppighed_dage', 'noter', 'aktiv']
const typeFejl = (e: unknown): never => {
  if (/UNIQUE/i.test(String(e))) throw new Brugerfejl('Kilden ligger allerede på din liste.', 'findes', 409)
  if (/FOREIGN KEY/i.test(String(e))) throw new Brugerfejl('Kildetypen eller profilen findes ikke længere.')
  throw e
}
/** Opretter én eller mange. Links, der allerede er på listen, springes over. */
export async function nyeKilder(db: D1Database, l: unknown): Promise<{ oprettet: number; fandtes: number }> {
  if (!Array.isArray(l) || !l.length || l.length > 200) throw new Brugerfejl('Tilføj mellem 1 og 200 kilder ad gangen.')
  const e = await egne(db), idag = dag(new Date())
  const r = await db.batch(l.map((k: KildeInd) => db.prepare(`INSERT INTO manuelle_kilder(${FELTER.join(',')},naeste,person_profil_id) VALUES(${FELTER.map(() => '?').join(',')},?,?) ON CONFLICT(url) DO NOTHING`)
    .bind(...laesKilde(k, e), idag, Number.isSafeInteger(k.personProfilId) ? k.personProfilId : null))).catch(typeFejl)
  const oprettet = r.reduce((n, x) => n + x.meta.changes, 0)
  return { oprettet, fandtes: l.length - oprettet }
}
export async function retKilde(db: D1Database, id: number, k: KildeInd) {
  const v = laesKilde(k, await egne(db)), idag = dag(new Date())
  const f = await db.prepare(`SELECT hyppighed_dage h,naeste,(SELECT max(tidspunkt) FROM gennemgange WHERE kilde_id=k.id AND resultat='gennemgaaet') sidst FROM manuelle_kilder k WHERE id=?`).bind(id).first<{ h: number; naeste: string; sidst: string | null }>()
  if (!f) throw new Brugerfejl('Kilden findes ikke længere.', 'findes_ikke', 404)
  // Ændres hyppigheden, regnes næste dag forfra
  const naeste = v[7] === f.h ? f.naeste : f.sidst ? naesteDag(dag(new Date(f.sidst)), v[7] as number) : idag
  await db.prepare(`UPDATE manuelle_kilder SET ${FELTER.map(x => x + '=?').join(',')},naeste=? WHERE id=?`).bind(...v, naeste, id).run().catch(typeFejl)
}
export const sletKilde = (db: D1Database, id: number) => db.prepare('DELETE FROM manuelle_kilder WHERE id=?').bind(id).run()

export async function gennemgaa(db: D1Database, id: number, resultat: unknown, nu = new Date()): Promise<{ id: number; foer: string }> {
  if (resultat !== 'gennemgaaet' && resultat !== 'sprunget_over') throw new Brugerfejl('Ukendt valg.')
  const k = await db.prepare('SELECT naeste,hyppighed_dage h FROM manuelle_kilder WHERE id=?').bind(id).first<{ naeste: string; h: number }>()
  if (!k) throw new Brugerfejl('Kilden findes ikke længere.', 'findes_ikke', 404)
  const idag = dag(nu), naeste = (resultat as Resultat) === 'gennemgaaet' ? naesteDag(idag, k.h) : naesteDag(idag, 1)
  const r = await db.batch([
    db.prepare('INSERT INTO gennemgange(kilde_id,tidspunkt,resultat) VALUES(?,?,?)').bind(id, nu.toISOString(), resultat),
    db.prepare('UPDATE manuelle_kilder SET naeste=? WHERE id=?').bind(naeste, id),
  ])
  return { id: r[0].meta.last_row_id, foer: k.naeste }
}
export async function fortrydGennemgang(db: D1Database, id: number, foer: unknown) {
  if (typeof foer !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(foer)) throw new Brugerfejl('Det kan ikke fortrydes.')
  await db.batch([
    db.prepare('UPDATE manuelle_kilder SET naeste=? WHERE id=(SELECT kilde_id FROM gennemgange WHERE id=?)').bind(foer, id),
    db.prepare('DELETE FROM gennemgange WHERE id=?').bind(id),
  ])
}

export async function nyPlatform(db: D1Database, p: PlatformInd): Promise<string> {
  const v = laesPlatform(p), id = 'e' + crypto.randomUUID().slice(0, 8)
  await db.batch([
    db.prepare('INSERT INTO platforme(id,navn,farve,soegeskabelon,vaert,egen,sortering) VALUES(?,?,?,?,?,1,8)').bind(id, v.navn, v.farve, v.soegeskabelon, v.vaert),
    db.prepare(`INSERT INTO kildetyper(platform_id,navn) VALUES(?1,'Side'),(?1,'Gruppe'),(?1,'Profil'),(?1,'Søgning')`).bind(id),
  ])
  return id
}
export async function retPlatform(db: D1Database, id: string, p: PlatformInd) {
  const v = laesPlatform(p)
  // På de indbyggede platforme kan kun søgeadressen ændres
  await db.prepare(`UPDATE platforme SET soegeskabelon=?2,navn=CASE egen WHEN 1 THEN ?3 ELSE navn END,farve=CASE egen WHEN 1 THEN ?4 ELSE farve END,vaert=CASE egen WHEN 1 THEN ?5 ELSE vaert END WHERE id=?1`).bind(id, v.soegeskabelon, v.navn, v.farve, v.vaert).run()
}
export async function sletPlatform(db: D1Database, id: string) {
  const brugt = await db.prepare(`SELECT EXISTS(SELECT 1 FROM fund WHERE platform_id=?1) OR EXISTS(SELECT 1 FROM person_profiler WHERE platform_id=?1) OR EXISTS(SELECT 1 FROM manuelle_kilder k JOIN kildetyper t ON t.id=k.kildetype_id WHERE t.platform_id=?1) b`).bind(id).first<number>('b')
  if (brugt) throw new Brugerfejl('Platformen bruges af kilder, personer eller fund. Slet eller flyt dem først.', 'i_brug', 409)
  await db.prepare('DELETE FROM platforme WHERE id=? AND egen=1').bind(id).run()
}

export async function hentPersoner(db: D1Database): Promise<Person[]> {
  const r = await db.prepare(`SELECT p.id,p.navn,p.rolle,p.parti,p.kommune,p.navneformer,p.flertydigt,p.aktiv,(SELECT json_group_array(json_object('id',x.id,'url',x.url,'platform',x.platform_id,'paaRunden',EXISTS(SELECT 1 FROM manuelle_kilder k WHERE k.url=x.url),'foelg',(SELECT CASE o.kun_match WHEN 1 THEN 'match' ELSE 'alt' END FROM overvaagede_konti o WHERE o.person_profil_id=x.id AND o.tilstand='foelg'))) FROM person_profiler x WHERE x.person_id=p.id) profiler FROM personer p ORDER BY p.navn COLLATE NOCASE`).all<R>()
  return r.results.map(p => ({ ...p, flertydigt: !!p.flertydigt, aktiv: !!p.aktiv, navneformer: p.navneformer ? JSON.parse(p.navneformer) : [], profiler: JSON.parse(p.profiler).map((x: R) => ({ ...x, paaRunden: !!x.paaRunden, foelg: x.foelg ?? 'nej' })) }) as Person)
}
const laesPerson = (p: PersonInd) => {
  const navn = kort(p?.navn, 120)
  if (!navn) throw new Brugerfejl('Personen mangler et navn.')
  const former = (Array.isArray(p.navneformer) ? p.navneformer : []).map(n => kort(n, 120)).filter(n => n && n !== navn).slice(0, 5)
  return [navn, kort(p.rolle, 120), kort(p.parti, 80), kort(p.kommune, 80), JSON.stringify(former), p.flertydigt ? 1 : 0, p.aktiv === false ? 0 : 1]
}
export async function nyePersoner(db: D1Database, l: unknown): Promise<number[]> {
  if (!Array.isArray(l) || !l.length || l.length > 200) throw new Brugerfejl('Tilføj mellem 1 og 200 personer ad gangen.')
  const e = await egne(db), klar = l.map((p: PersonInd) => ({ v: laesPerson(p), pr: (p.profiler ?? []).slice(0, 20).map(u => laesLink(String(u), e)) }))
  const r = await db.batch<{ id: number }>(klar.map(k => db.prepare('INSERT INTO personer(navn,rolle,parti,kommune,navneformer,flertydigt,aktiv) VALUES(?,?,?,?,?,?,?) RETURNING id').bind(...k.v)))
  const ider = r.map(x => x.results[0].id)
  const pr = klar.flatMap((k, i) => k.pr.map(x => db.prepare('INSERT OR IGNORE INTO person_profiler(person_id,platform_id,url) VALUES(?,?,?)').bind(ider[i], x.platform, x.url)))
  if (pr.length) await db.batch(pr)
  return ider
}
export async function retPerson(db: D1Database, id: number, p: PersonInd) {
  const v = laesPerson(p), e = await egne(db), pr = (p.profiler ?? []).slice(0, 20).map(u => laesLink(String(u), e))
  const r = await db.batch([
    db.prepare('UPDATE personer SET navn=?,rolle=?,parti=?,kommune=?,navneformer=?,flertydigt=?,aktiv=? WHERE id=?').bind(...v, id),
    db.prepare('DELETE FROM person_profiler WHERE person_id=? AND url NOT IN(SELECT value FROM json_each(?))').bind(id, JSON.stringify(pr.map(x => x.url))),
    ...pr.map(x => db.prepare('INSERT OR IGNORE INTO person_profiler(person_id,platform_id,url) SELECT id,?2,?3 FROM personer WHERE id=?1').bind(id, x.platform, x.url)),
  ])
  if (!r[0].meta.changes) throw new Brugerfejl('Personen findes ikke længere.', 'findes_ikke', 404)
}
export const sletPerson = (db: D1Database, id: number) => db.prepare('DELETE FROM personer WHERE id=?').bind(id).run()
