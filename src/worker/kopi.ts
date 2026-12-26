import { Brugerfejl, type Eksport } from '../faelles/typer'
import { KOPIFORMAT, KOPIVERSION, type Kopitabel } from '../faelles/kopi'
import { nuIso } from './fund'
import { hentValg, laesPlan, naesteGang, regelaendring, saet } from './scan'

/**
 * Sikkerhedskopien bruger navne og links i stedet for databasens egne numre, så den kan lægges ind i en anden database.
 * Al omregning sker i SQL. Workeren har for lidt regnetid til at læse en stor fil selv.
 */
const F = `f.platform_id||'|'||f.ekstern_id`, P = (p: string) => `${p}.navn||'|'||coalesce(${p}.parti,'')||'|'||coalesce(${p}.kommune,'')`
const VALG = `('navn','graenser','scan_plan','bluesky_pause','ryd_irrelevant','ryd_laest')`
/** Fund, som journalisten har arbejdet med. Resten kan findes igen */
const ARBEJDET = `(f.manuel=1 OR a.gemt=1 OR a.opfoelgning IS NOT NULL OR a.status NOT IN('ulaest','laest','irrelevant') OR EXISTS(SELECT 1 FROM noter x WHERE x.fund_id=f.id) OR EXISTS(SELECT 1 FROM fund_tags x WHERE x.fund_id=f.id) OR EXISTS(SELECT 1 FROM sag_fund x WHERE x.fund_id=f.id) OR EXISTS(SELECT 1 FROM kontaktpersoner x WHERE x.fund_id=f.id))`
const MED = `fund f JOIN arbejde a ON a.fund_id=f.id WHERE ${ARBEJDET}`
const obj = (felter: string[], ...mere: string[]) => `SELECT json_object(${[...felter.map(x => { const [a, b] = x.split('.').length > 1 ? [x.split('.')[1], x] : [x, x]; return `'${a}',${b}` }), ...mere].join(',')}) j`

const HENT: Record<Kopitabel, string> = {
  platforme: `${obj(['id', 'navn', 'farve', 'soegeskabelon', 'vaert', 'egen', 'sortering'])} FROM platforme ORDER BY sortering,id`,
  kildetyper: `${obj(['navn'], `'platform',platform_id`)} FROM kildetyper ORDER BY id`,
  profiler: `${obj(['p.navn', 'p.beskrivelse', 'p.farve', 'p.aktiv', 'p.sprog', 'p.er_sted', 'p.sortering'], `'steder',json((SELECT json_group_array(q.navn) FROM json_each(p.steder_fra) s JOIN soegeprofiler q ON q.id=s.value))`)} FROM soegeprofiler p ORDER BY p.sortering,p.id`,
  noegleord: `${obj(['n.ord', 'n.rolle', 'n.match', 'n.flertydigt', 'n.undtagelser'], `'profil',p.navn`)} FROM noegleord n JOIN soegeprofiler p ON p.id=n.profil_id ORDER BY n.id`,
  scoreregler: `${obj(['kategori', 'ord', 'match', 'undtagelser', 'vaegt'])} FROM scoreregler ORDER BY id`,
  personer: `${obj(['navn', 'navneformer', 'rolle', 'parti', 'kommune', 'flertydigt', 'aktiv'])} FROM personer ORDER BY id`,
  personprofiler: `${obj(['x.url'], `'platform',x.platform_id,'person',${P('p')}`)} FROM person_profiler x JOIN personer p ON p.id=x.person_id ORDER BY x.id`,
  konti: `${obj(['o.ekstern_id', 'o.navn', 'o.tilstand', 'o.kun_match'], `'person',(SELECT ${P('p')} FROM person_profiler x JOIN personer p ON p.id=x.person_id WHERE x.id=o.person_profil_id),'url',(SELECT url FROM person_profiler WHERE id=o.person_profil_id)`)} FROM overvaagede_konti o ORDER BY o.id`,
  kilder: `${obj(['k.navn', 'k.url', 'k.omraade', 'k.kategori', 'k.prioritet', 'k.medlemmer', 'k.hyppighed_dage', 'k.naeste', 'k.noter', 'k.aktiv'], `'platform',t.platform_id,'type',t.navn,'sidst',(SELECT max(tidspunkt) FROM gennemgange g WHERE g.kilde_id=k.id AND g.resultat='gennemgaaet')`)} FROM manuelle_kilder k JOIN kildetyper t ON t.id=k.kildetype_id ORDER BY k.id`,
  // Teksten fra Bluesky er ikke med. Den hentes igen ved næste scanning
  fund: `${obj(['f.url', 'f.manuel', 'f.registreret', 'f.offentliggjort', 'f.score', 'f.score_forklaring', 'f.hoej_aktivitet', 'f.slettet_hos_kilden', 'a.status', 'a.gemt', 'a.opfoelgning', 'a.aendret'], `'platform',f.platform_id,'ekstern',f.ekstern_id,'f',${F}`, ...['afsender_navn', 'forum', 'overskrift', 'tekst', 'soegetekst'].map(x => `'${x}',CASE f.manuel WHEN 1 THEN f.${x} END`))} FROM ${MED} ORDER BY f.id`,
  match: `${obj(['m.ord'], `'f',${F},'profil',p.navn`)} FROM fund_match m JOIN fund f ON f.id=m.fund_id JOIN arbejde a ON a.fund_id=f.id JOIN soegeprofiler p ON p.id=m.profil_id WHERE ${ARBEJDET}`,
  sager: `${obj(['titel', 'status', 'opfoelgning', 'oprettet', 'aendret'])} FROM sager ORDER BY id`,
  sagfund: `${obj([], `'sag',s.oprettet,'f',${F}`)} FROM sag_fund x JOIN sager s ON s.id=x.sag_id JOIN fund f ON f.id=x.fund_id`,
  noter: `${obj(['n.tekst', 'n.soegetekst', 'n.oprettet', 'n.aendret'], `'sag',s.oprettet,'f',${F}`)} FROM noter n LEFT JOIN sager s ON s.id=n.sag_id LEFT JOIN fund f ON f.id=n.fund_id ORDER BY n.id`,
  tags: `${obj(['t.navn'], `'f',${F}`)} FROM fund_tags x JOIN tags t ON t.id=x.tag_id JOIN fund f ON f.id=x.fund_id`,
  kontakter: `${obj(['k.navn', 'k.rolle', 'k.telefon', 'k.mail'], `'sag',s.oprettet,'f',${F}`)} FROM kontaktpersoner k LEFT JOIN sager s ON s.id=k.sag_id LEFT JOIN fund f ON f.id=k.fund_id ORDER BY k.id`,
  indstillinger: `${obj(['noegle', 'vaerdi'])} FROM indstillinger WHERE noegle IN${VALG}`,
}

const linjer = (r: D1Result<any>) => '[' + r.results.map(x => x.j).join(',\n') + ']'
export async function hentKopi(db: D1Database): Promise<string> {
  const navne = Object.keys(HENT) as Kopitabel[], r = await db.batch(navne.map(n => db.prepare(HENT[n])))
  return `{"format":"${KOPIFORMAT}","version":${KOPIVERSION},"lavet":"${nuIso()}","data":{\n${navne.map((n, i) => `"${n}":${linjer(r[i])}`).join(',\n')}\n}}`
}
export const kopiTaget = (db: D1Database) => saet(db, 'seneste_kopi', nuIso()).run()

const fra = (t: Kopitabel) => `gendan_data g JOIN json_each(g.v) j ON g.k='${t}'`
const V = (x: string) => `j.value->>'${x}'`, VL = (...l: string[]) => l.map(V).join(',')
const LINK = `(${V('url')} LIKE 'https://%' OR ${V('url')} LIKE 'http://%')`
const FUND = `fund f ON f.platform_id=substr(${V('f')},1,instr(${V('f')},'|')-1) AND f.ekstern_id=substr(${V('f')},instr(${V('f')},'|')+1)`
const PERSON = `personer p ON p.navn=substr(${V('person')},1,instr(${V('person')},'|')-1) AND ${P('p')}=${V('person')}`

/** Lægges ind i rækkefølge. Findes noget i forvejen, bliver det stående, medmindre kopien er nyere */
const IND: [string, string][] = [
  ['', `INSERT INTO platforme(id,navn,farve,soegeskabelon,vaert,egen,sortering) SELECT ${VL('id', 'navn', 'farve', 'soegeskabelon', 'vaert')},1,8 FROM ${fra('platforme')} WHERE ${V('egen')}=1 ON CONFLICT DO NOTHING`],
  ['', `INSERT INTO kildetyper(platform_id,navn) SELECT p.id,${V('navn')} FROM ${fra('kildetyper')} JOIN platforme p ON p.id=${V('platform')} WHERE true ON CONFLICT DO NOTHING`],
  ['profiler', `INSERT INTO soegeprofiler(navn,beskrivelse,farve,aktiv,sprog,er_sted,steder_fra,sortering) SELECT ${VL('navn', 'beskrivelse', 'farve', 'aktiv', 'sprog', 'er_sted')},'!',${V('sortering')} FROM ${fra('profiler')} WHERE NOT EXISTS(SELECT 1 FROM soegeprofiler q WHERE q.navn=${V('navn')}) ORDER BY g.rowid,j.key`],
  ['', `INSERT INTO noegleord(profil_id,ord,rolle,match,flertydigt,undtagelser) SELECT p.id,${VL('ord', 'rolle', 'match', 'flertydigt', 'undtagelser')} FROM ${fra('noegleord')} JOIN soegeprofiler p ON p.navn=${V('profil')} AND p.steder_fra='!' ORDER BY g.rowid,j.key`],
  ['', `UPDATE soegeprofiler SET steder_fra=(SELECT json_group_array(q.id) FROM ${fra('profiler')} JOIN json_each(j.value,'$.steder') s JOIN soegeprofiler q ON q.navn=s.value WHERE ${V('navn')}=soegeprofiler.navn) WHERE steder_fra='!'`],
  ['', `INSERT INTO scoreregler(kategori,ord,match,undtagelser,vaegt) SELECT ${VL('kategori', 'ord', 'match', 'undtagelser', 'vaegt')} FROM ${fra('scoreregler')} WHERE NOT EXISTS(SELECT 1 FROM scoreregler q WHERE q.kategori=${V('kategori')} AND q.ord=${V('ord')}) ORDER BY g.rowid,j.key`],
  ['personer', `INSERT INTO personer(navn,navneformer,rolle,parti,kommune,flertydigt,aktiv) SELECT ${VL('navn', 'navneformer', 'rolle', 'parti', 'kommune', 'flertydigt', 'aktiv')} FROM ${fra('personer')} WHERE NOT EXISTS(SELECT 1 FROM personer q WHERE q.navn=${V('navn')} AND q.parti IS ${V('parti')} AND q.kommune IS ${V('kommune')}) ORDER BY g.rowid,j.key`],
  ['', `INSERT INTO person_profiler(person_id,platform_id,url) SELECT p.id,q.id,${V('url')} FROM ${fra('personprofiler')} JOIN ${PERSON} JOIN platforme q ON q.id=${V('platform')} WHERE ${LINK} ON CONFLICT DO NOTHING`],
  ['', `INSERT INTO overvaagede_konti(ekstern_id,navn,tilstand,kun_match,person_profil_id) SELECT ${VL('ekstern_id', 'navn', 'tilstand', 'kun_match')},(SELECT x.id FROM person_profiler x JOIN ${PERSON} AND p.id=x.person_id WHERE x.url=${V('url')}) FROM ${fra('konti')} WHERE true ON CONFLICT DO NOTHING`],
  ['kilder', `INSERT INTO manuelle_kilder(navn,url,omraade,kategori,prioritet,medlemmer,hyppighed_dage,naeste,noter,aktiv,kildetype_id,person_profil_id) SELECT ${VL('navn', 'url', 'omraade', 'kategori', 'prioritet', 'medlemmer', 'hyppighed_dage', 'naeste', 'noter', 'aktiv')},t.id,(SELECT min(id) FROM person_profiler x WHERE x.url=${V('url')}) FROM ${fra('kilder')} JOIN kildetyper t ON t.platform_id=${V('platform')} AND t.navn=${V('type')} WHERE ${LINK} ORDER BY g.rowid,j.key ON CONFLICT DO NOTHING`],
  ['', `INSERT INTO gennemgange(kilde_id,tidspunkt,resultat) SELECT k.id,${V('sidst')},'gennemgaaet' FROM ${fra('kilder')} JOIN manuelle_kilder k ON k.url=${V('url')} WHERE ${V('sidst')} IS NOT NULL AND NOT EXISTS(SELECT 1 FROM gennemgange x WHERE x.kilde_id=k.id AND x.tidspunkt=${V('sidst')})`],
  ['fund', `INSERT INTO fund(platform_id,ekstern_id,url,manuel,registreret,offentliggjort,score,score_forklaring,hoej_aktivitet,slettet_hos_kilden,afsender_navn,forum,overskrift,tekst,soegetekst) SELECT q.id,${VL('ekstern', 'url', 'manuel', 'registreret', 'offentliggjort', 'score', 'score_forklaring', 'hoej_aktivitet', 'slettet_hos_kilden', 'afsender_navn', 'forum', 'overskrift', 'tekst')},coalesce(${V('soegetekst')},'') FROM ${fra('fund')} JOIN platforme q ON q.id=${V('platform')} WHERE ${LINK} ORDER BY g.rowid,j.key ON CONFLICT DO NOTHING`],
  ['', `INSERT INTO arbejde(fund_id,status,gemt,opfoelgning,aendret) SELECT f.id,${VL('status', 'gemt', 'opfoelgning', 'aendret')} FROM ${fra('fund')} JOIN ${FUND} WHERE true ON CONFLICT(fund_id) DO UPDATE SET status=excluded.status,gemt=excluded.gemt,opfoelgning=excluded.opfoelgning,aendret=excluded.aendret WHERE excluded.aendret>arbejde.aendret`],
  ['', `INSERT INTO fund_match(fund_id,profil_id,ord) SELECT f.id,p.id,${V('ord')} FROM ${fra('match')} JOIN ${FUND} JOIN soegeprofiler p ON p.navn=${V('profil')} WHERE true ON CONFLICT DO NOTHING`],
  // En sag kendes på det øjeblik, den blev oprettet, så den godt kan have fået ny titel
  ['sager', `INSERT INTO sager(titel,status,opfoelgning,oprettet,aendret) SELECT ${VL('titel', 'status', 'opfoelgning', 'oprettet', 'aendret')} FROM ${fra('sager')} WHERE NOT EXISTS(SELECT 1 FROM sager q WHERE q.oprettet=${V('oprettet')}) ORDER BY g.rowid,j.key`],
  ['', `UPDATE sager SET (titel,status,opfoelgning,aendret)=(SELECT ${VL('titel', 'status', 'opfoelgning', 'aendret')} FROM ${fra('sager')} WHERE ${V('oprettet')}=sager.oprettet) WHERE EXISTS(SELECT 1 FROM ${fra('sager')} WHERE ${V('oprettet')}=sager.oprettet AND ${V('aendret')}>sager.aendret)`],
  ['', `INSERT INTO sag_fund(sag_id,fund_id) SELECT s.id,f.id FROM ${fra('sagfund')} JOIN sager s ON s.oprettet=${V('sag')} JOIN ${FUND} WHERE true ON CONFLICT DO NOTHING`],
  ['noter', `INSERT INTO noter(fund_id,sag_id,tekst,soegetekst,oprettet,aendret) SELECT f.id,s.id,${VL('tekst', 'soegetekst', 'oprettet', 'aendret')} FROM ${fra('noter')} LEFT JOIN ${FUND} LEFT JOIN sager s ON s.oprettet=${V('sag')} WHERE (f.id IS NULL)<>(s.id IS NULL) AND NOT EXISTS(SELECT 1 FROM noter n WHERE n.fund_id IS f.id AND n.sag_id IS s.id AND n.oprettet=${V('oprettet')}) ORDER BY g.rowid,j.key`],
  ['', `UPDATE noter SET (tekst,soegetekst,aendret)=(SELECT ${VL('tekst', 'soegetekst', 'aendret')} FROM ${fra('noter')} WHERE ${V('oprettet')}=noter.oprettet) WHERE EXISTS(SELECT 1 FROM ${fra('noter')} WHERE ${V('oprettet')}=noter.oprettet AND ${V('aendret')}>noter.aendret)`],
  ['', `INSERT INTO tags(navn) SELECT DISTINCT ${V('navn')} FROM ${fra('tags')} WHERE true ON CONFLICT DO NOTHING`],
  ['', `INSERT INTO fund_tags(fund_id,tag_id) SELECT f.id,t.id FROM ${fra('tags')} JOIN ${FUND} JOIN tags t ON t.navn=${V('navn')} WHERE true ON CONFLICT DO NOTHING`],
  ['kontakter', `INSERT INTO kontaktpersoner(fund_id,sag_id,navn,rolle,telefon,mail) SELECT f.id,s.id,${VL('navn', 'rolle', 'telefon', 'mail')} FROM ${fra('kontakter')} LEFT JOIN ${FUND} LEFT JOIN sager s ON s.oprettet=${V('sag')} WHERE (f.id IS NULL)<>(s.id IS NULL) AND NOT EXISTS(SELECT 1 FROM kontaktpersoner k WHERE k.fund_id IS f.id AND k.sag_id IS s.id AND k.navn=${V('navn')} AND k.telefon IS ${V('telefon')} AND k.mail IS ${V('mail')})`],
]
const TOEM = [`fund`, `sager`, `tags`, `sagsforslag`, `manuelle_kilder`, `personer`, `overvaagede_konti`, `soegeprofiler`, `scoreregler`, `platforme WHERE egen=1`]

/** Én linje pr. bid: tabellens navn og derefter en liste i JSON. Alt sker i én transaktion, så en fejl ændrer ingenting */
export async function gendan(db: D1Database, maade: string, krop: string): Promise<Record<string, number>> {
  if (maade !== 'flet' && maade !== 'erstat') throw new Brugerfejl('Vælg, om kopien skal flettes ind eller erstatte det hele.')
  const bidder = krop.split('\n').filter(Boolean).map(l => { const i = l.indexOf('['); return [l.slice(0, i), l.slice(i)] })
  if (!bidder.length || bidder.length > 200 || bidder.some(([k]) => !(k in HENT))) throw new Brugerfejl('Filen er ikke en sikkerhedskopi fra Kilderadar.')
  const erstat = maade === 'erstat', foer = [
    db.prepare('DELETE FROM gendan_data'), ...bidder.map(([k, v]) => db.prepare('INSERT INTO gendan_data VALUES(?,?)').bind(k, v)),
    ...(erstat ? TOEM.map(t => db.prepare('DELETE FROM ' + t)) : []),
  ]
  const efter = erstat ? [
    db.prepare(`UPDATE platforme SET soegeskabelon=(SELECT ${V('soegeskabelon')} FROM ${fra('platforme')} WHERE ${V('id')}=platforme.id) WHERE egen=0 AND id IN(SELECT ${V('id')} FROM ${fra('platforme')})`),
    db.prepare(`INSERT OR REPLACE INTO indstillinger SELECT ${VL('noegle', 'vaerdi')} FROM ${fra('indstillinger')} WHERE ${V('noegle')} IN${VALG}`),
  ] : []
  let r: D1Result[]
  try { r = await db.batch([...foer, ...IND.map(([, s]) => db.prepare(s)), ...efter, db.prepare('DELETE FROM gendan_data')]) }
  catch (e) {
    if (/malformed JSON|constraint|datatype/i.test(String(e))) throw new Brugerfejl('Kopien er beskadiget og kunne ikke lægges ind. Intet er ændret.')
    throw e
  }
  if (erstat) await db.prepare(`UPDATE scanningskoe SET naeste=? WHERE opgave IN('ord','konto')`).bind(naesteGang(laesPlan((await hentValg(db, ['scan_plan'])).scan_plan), Date.now())).run()
  await regelaendring(db)
  return Object.fromEntries(IND.flatMap(([n], i) => (n ? [[n, r[foer.length + i].meta.changes]] : [])))
}

/** Egne noter og oplysninger. Andres tekst er kun med, når brugeren selv har skrevet den ind */
const EGEN = (x: string) => `CASE f.manuel WHEN 1 THEN ${x} END`
export async function hentEksport(db: D1Database, alt: boolean): Promise<string> {
  const r = await db.batch([
    `SELECT json_object('id',f.id,'platform',p.navn,'url',f.url,'registreret',f.registreret,'offentliggjort',f.offentliggjort,'overskrift',${EGEN('f.overskrift')},'tekst',${EGEN('f.tekst')},'afsender',${EGEN('f.afsender_navn')},'forum',${EGEN('f.forum')},'status',a.status,'gemt',json(iif(a.gemt,'true','false')),'opfoelgning',a.opfoelgning,'relevans',f.score,
      'tags',json((SELECT json_group_array(t.navn) FROM fund_tags x JOIN tags t ON t.id=x.tag_id WHERE x.fund_id=f.id)),'profiler',json((SELECT json_group_array(DISTINCT q.navn) FROM fund_match x JOIN soegeprofiler q ON q.id=x.profil_id WHERE x.fund_id=f.id)),'sager',json((SELECT json_group_array(sag_id) FROM sag_fund WHERE fund_id=f.id))) j
      FROM fund f JOIN arbejde a ON a.fund_id=f.id JOIN platforme p ON p.id=f.platform_id ${alt ? '' : 'WHERE ' + ARBEJDET} ORDER BY f.registreret DESC,f.id DESC LIMIT 10000`,
    `SELECT json_object('fund',fund_id,'sag',sag_id,'tekst',tekst,'oprettet',oprettet) j FROM noter ORDER BY id`,
    `SELECT json_object('id',id,'titel',titel,'status',status,'opfoelgning',opfoelgning,'oprettet',oprettet) j FROM sager ORDER BY id`,
    `SELECT json_object('fund',fund_id,'sag',sag_id,'navn',navn,'rolle',rolle,'telefon',telefon,'mail',mail) j FROM kontaktpersoner ORDER BY id`,
  ].map(s => db.prepare(s)))
  return `{${(['fund', 'noter', 'sager', 'kontakter'] satisfies (keyof Eksport)[]).map((n, i) => `"${n}":${linjer(r[i])}`).join(',')}}`
}
