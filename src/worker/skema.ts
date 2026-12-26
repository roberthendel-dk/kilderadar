import { PLATFORMTYPER } from '../faelles/platforme'
import { STANDARDINSTITUTION, STANDARDPROFILER, STANDARDSIGNAL, STANDARDVAEGTE } from '../faelles/standard'

const q = (s: string) => `'${s.replaceAll("'", "''")}'`

/**
 * Databasens opbygning. Hver migrering kører præcis én gang, i én samlet transaktion.
 * Ret aldrig i en migrering, der er udgivet. Tilføj en ny.
 */
export const MIGRERINGER: string[][] = [[
  `CREATE TABLE platforme(id TEXT PRIMARY KEY,navn TEXT NOT NULL,ikon TEXT,farve TEXT,soegeskabelon TEXT,egen INTEGER NOT NULL DEFAULT 0,sortering INTEGER)`,
  `CREATE TABLE kildetyper(id INTEGER PRIMARY KEY,platform_id TEXT NOT NULL REFERENCES platforme(id) ON DELETE CASCADE,navn TEXT NOT NULL,UNIQUE(platform_id,navn))`,
  // Indhold fra platformene
  `CREATE TABLE fund(id INTEGER PRIMARY KEY,platform_id TEXT NOT NULL REFERENCES platforme(id),ekstern_id TEXT NOT NULL,url TEXT NOT NULL,traad_url TEXT,afsender_id TEXT,afsender_navn TEXT,afsender_handle TEXT,afsender_url TEXT,forum TEXT,overskrift TEXT,tekst TEXT,soegetekst TEXT NOT NULL DEFAULT '',billede_url TEXT,sprog TEXT,offentliggjort TEXT,registreret TEXT NOT NULL,svar INTEGER,reaktioner INTEGER,delinger INTEGER,opdateret TEXT,manuel INTEGER NOT NULL DEFAULT 0,slettet_hos_kilden TEXT,score INTEGER,score_forklaring TEXT,hoej_aktivitet INTEGER NOT NULL DEFAULT 0,tekst_hash TEXT,UNIQUE(platform_id,ekstern_id))`,
  `CREATE INDEX fund_registreret ON fund(registreret DESC,id DESC)`,
  `CREATE INDEX fund_manuel ON fund(registreret DESC) WHERE manuel=1`,
  `CREATE INDEX fund_aktivitet ON fund(registreret DESC) WHERE hoej_aktivitet=1`,
  `CREATE INDEX fund_relevans ON fund(registreret DESC) WHERE score>=60`,
  // Journalistens arbejde
  `CREATE TABLE arbejde(fund_id INTEGER PRIMARY KEY REFERENCES fund(id) ON DELETE CASCADE,status TEXT NOT NULL DEFAULT 'ulaest' CHECK(status IN('ulaest','laest','interessant','opfoelgning','research','artikelide','publiceret','irrelevant','arkiveret')),gemt INTEGER NOT NULL DEFAULT 0,opfoelgning TEXT,aendret TEXT NOT NULL)`,
  `CREATE INDEX arbejde_status ON arbejde(status)`,
  `CREATE INDEX arbejde_gemt ON arbejde(fund_id) WHERE gemt=1`,
  `CREATE INDEX arbejde_dato ON arbejde(opfoelgning) WHERE opfoelgning IS NOT NULL`,
  `CREATE TABLE sager(id INTEGER PRIMARY KEY,titel TEXT NOT NULL,status TEXT NOT NULL,oprettet TEXT NOT NULL,aendret TEXT NOT NULL)`,
  `CREATE TABLE noter(id INTEGER PRIMARY KEY,fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,sag_id INTEGER REFERENCES sager(id) ON DELETE CASCADE,tekst TEXT NOT NULL,soegetekst TEXT NOT NULL,oprettet TEXT NOT NULL,aendret TEXT NOT NULL,CHECK((fund_id IS NULL)<>(sag_id IS NULL)))`,
  `CREATE INDEX noter_fund ON noter(fund_id)`,
  `CREATE TABLE tags(id INTEGER PRIMARY KEY,navn TEXT NOT NULL UNIQUE COLLATE NOCASE)`,
  `CREATE TABLE fund_tags(fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,tag_id INTEGER REFERENCES tags(id) ON DELETE CASCADE,PRIMARY KEY(fund_id,tag_id)) WITHOUT ROWID`,
  `CREATE TABLE sag_fund(sag_id INTEGER REFERENCES sager(id) ON DELETE CASCADE,fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,PRIMARY KEY(sag_id,fund_id)) WITHOUT ROWID`,
  `CREATE TABLE sagsforslag(id INTEGER PRIMARY KEY,noegle TEXT NOT NULL UNIQUE,begrundelse TEXT NOT NULL,fund_ider TEXT NOT NULL,uafhaengige INTEGER NOT NULL,tilstand TEXT NOT NULL DEFAULT 'ny',oprettet TEXT NOT NULL)`,
  `CREATE TABLE kontaktpersoner(id INTEGER PRIMARY KEY,sag_id INTEGER REFERENCES sager(id) ON DELETE CASCADE,fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,navn TEXT NOT NULL,rolle TEXT,telefon TEXT,mail TEXT)`,
  // Søgning
  `CREATE TABLE soegeprofiler(id INTEGER PRIMARY KEY,navn TEXT NOT NULL,beskrivelse TEXT,farve TEXT NOT NULL,ikon TEXT,aktiv INTEGER NOT NULL DEFAULT 1,sprog TEXT DEFAULT 'da',interval_min INTEGER NOT NULL DEFAULT 15,min_reaktioner INTEGER NOT NULL DEFAULT 0,notifikation TEXT,sortering INTEGER)`,
  `CREATE TABLE noegleord(id INTEGER PRIMARY KEY,profil_id INTEGER NOT NULL REFERENCES soegeprofiler(id) ON DELETE CASCADE,ord TEXT NOT NULL,rolle TEXT NOT NULL CHECK(rolle IN('mindst_et','ogsaa','stoette','ikke')),match TEXT NOT NULL DEFAULT 'helt_ord' CHECK(match IN('helt_ord','starter_med','frase')),flertydigt INTEGER NOT NULL DEFAULT 0,undtagelser TEXT)`,
  `CREATE TABLE personer(id INTEGER PRIMARY KEY,navn TEXT NOT NULL,navneformer TEXT,rolle TEXT,parti TEXT,kommune TEXT,flertydigt INTEGER NOT NULL DEFAULT 0,aktiv INTEGER NOT NULL DEFAULT 1,kilde_url TEXT,kontrolleret TEXT)`,
  `CREATE TABLE person_profiler(id INTEGER PRIMARY KEY,person_id INTEGER NOT NULL REFERENCES personer(id) ON DELETE CASCADE,platform_id TEXT NOT NULL REFERENCES platforme(id),url TEXT NOT NULL,UNIQUE(person_id,url))`,
  `CREATE TABLE overvaagede_konti(id INTEGER PRIMARY KEY,person_profil_id INTEGER REFERENCES person_profiler(id) ON DELETE CASCADE,kun_match INTEGER NOT NULL DEFAULT 1,profil_id INTEGER REFERENCES soegeprofiler(id) ON DELETE CASCADE,ekstern_id TEXT NOT NULL,navn TEXT,tilstand TEXT NOT NULL DEFAULT 'foelg' CHECK(tilstand IN('foelg','ignorer')))`,
  `CREATE TABLE fund_match(fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,profil_id INTEGER REFERENCES soegeprofiler(id) ON DELETE CASCADE,ord TEXT NOT NULL,PRIMARY KEY(profil_id,fund_id,ord)) WITHOUT ROWID`,
  `CREATE INDEX fund_match_fund ON fund_match(fund_id)`,
  `CREATE TABLE scoreregler(id INTEGER PRIMARY KEY,kategori TEXT NOT NULL,ord TEXT,match TEXT,undtagelser TEXT,vaegt INTEGER)`,
  `CREATE TABLE aktivitet(fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,maalt TEXT,svar INTEGER,reaktioner INTEGER,delinger INTEGER,PRIMARY KEY(fund_id,maalt)) WITHOUT ROWID`,
  // Manuel runde
  `CREATE TABLE manuelle_kilder(id INTEGER PRIMARY KEY,person_profil_id INTEGER REFERENCES person_profiler(id) ON DELETE SET NULL,kildetype_id INTEGER NOT NULL REFERENCES kildetyper(id),navn TEXT NOT NULL,url TEXT NOT NULL UNIQUE,omraade TEXT,kategori TEXT,prioritet INTEGER NOT NULL DEFAULT 2,medlemmer INTEGER,hyppighed_dage INTEGER NOT NULL DEFAULT 1,naeste TEXT,noter TEXT,aktiv INTEGER NOT NULL DEFAULT 1)`,
  `CREATE INDEX kilder_naeste ON manuelle_kilder(naeste) WHERE aktiv=1`,
  `CREATE TABLE gennemgange(id INTEGER PRIMARY KEY,kilde_id INTEGER NOT NULL REFERENCES manuelle_kilder(id) ON DELETE CASCADE,tidspunkt TEXT NOT NULL,resultat TEXT NOT NULL CHECK(resultat IN('gennemgaaet','sprunget_over')))`,
  `CREATE INDEX gennemgange_tid ON gennemgange(tidspunkt)`,
  // Drift
  `CREATE TABLE scanningskoe(id INTEGER PRIMARY KEY,opgave TEXT NOT NULL,noegle TEXT NOT NULL,naeste TEXT NOT NULL,laast_til TEXT,forsoeg INTEGER NOT NULL DEFAULT 0,seneste_id TEXT,UNIQUE(opgave,noegle))`,
  `CREATE INDEX koe_naeste ON scanningskoe(naeste)`,
  `CREATE TABLE scanningslog(id INTEGER PRIMARY KEY,start TEXT NOT NULL,slut TEXT,resultat TEXT NOT NULL,soegninger INTEGER,nye INTEGER,fejl TEXT)`,
  `CREATE TABLE kvoteforbrug(dag TEXT,ressource TEXT,antal INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(dag,ressource)) WITHOUT ROWID`,
  `CREATE TABLE huskede_id(platform_id TEXT,ekstern_id TEXT,slettet TEXT NOT NULL,PRIMARY KEY(platform_id,ekstern_id)) WITHOUT ROWID`,
  `CREATE TABLE sessioner(token_hash TEXT PRIMARY KEY,oprettet TEXT NOT NULL,udloeber TEXT NOT NULL) WITHOUT ROWID`,
  `CREATE TABLE loginforsoeg(klient_hmac TEXT PRIMARY KEY,antal INTEGER NOT NULL,nulstilles TEXT NOT NULL) WITHOUT ROWID`,
  `CREATE TABLE push_abonnementer(endpoint TEXT PRIMARY KEY,enhed TEXT,oprettet TEXT NOT NULL)`,
  `CREATE TABLE indstillinger(noegle TEXT PRIMARY KEY,vaerdi TEXT NOT NULL) WITHOUT ROWID`,
  `INSERT INTO platforme(id,navn,sortering) VALUES('bluesky','Bluesky',1),('facebook','Facebook',2),('instagram','Instagram',3),('tiktok','TikTok',4),('linkedin','LinkedIn',5),('x','X',6),('youtube','YouTube',7),('reddit','Reddit',8),('web','Anden webside',9)`,
], [
  // Fase 2: den manuelle runde
  `ALTER TABLE platforme ADD COLUMN vaert TEXT`,
  `CREATE INDEX gennemgange_kilde ON gennemgange(kilde_id,resultat,tidspunkt DESC)`,
  ...Object.entries(PLATFORMTYPER).flatMap(([id, [s, ...typer]]) => [
    ...(s ? [`UPDATE platforme SET soegeskabelon='${s}' WHERE id='${id}'`] : []),
    `INSERT INTO kildetyper(platform_id,navn) VALUES${typer.map(t => `('${id}','${t}')`).join(',')}`,
  ]),
], [
  // Fase 3: automatisk scanning
  `ALTER TABLE soegeprofiler ADD COLUMN er_sted INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE soegeprofiler ADD COLUMN steder_fra TEXT NOT NULL DEFAULT '[]'`,
  `ALTER TABLE scanningskoe ADD COLUMN interval_min INTEGER NOT NULL DEFAULT 15`,
  `ALTER TABLE fund ADD COLUMN link_titel TEXT`,
  `ALTER TABLE fund ADD COLUMN link_url TEXT`,
  `ALTER TABLE fund ADD COLUMN mangler INTEGER NOT NULL DEFAULT 0`,
  `CREATE INDEX fund_opdateret ON fund(opdateret) WHERE manuel=0 AND slettet_hos_kilden IS NULL`,
  `CREATE UNIQUE INDEX konti_unik ON overvaagede_konti(ekstern_id)`,
  `CREATE TABLE fund_person(fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,person_id INTEGER REFERENCES personer(id) ON DELETE CASCADE,PRIMARY KEY(fund_id,person_id)) WITHOUT ROWID`,
  `CREATE INDEX fund_person_person ON fund_person(person_id)`,
  ...STANDARDPROFILER.flatMap(p => [
    `INSERT INTO soegeprofiler(id,navn,beskrivelse,farve,er_sted,steder_fra,sortering) VALUES(${p.id},${q(p.navn)},${q(p.beskrivelse!)},'${p.farve}',${+p.erSted},'${JSON.stringify(p.stederFra)}',${p.id})`,
    `INSERT INTO noegleord(profil_id,ord,rolle,match,flertydigt,undtagelser) VALUES${p.ord.map(o => `(${p.id},${q(o.ord)},'${o.rolle}','${o.match}',${+!!o.flertydigt},${q(JSON.stringify(o.undtagelser ?? []))})`).join(',')}`,
  ]),
  ...([['signal', STANDARDSIGNAL], ['institution', STANDARDINSTITUTION]] as const).map(([k, l]) => `INSERT INTO scoreregler(kategori,ord,match,undtagelser) VALUES${l.map(o => `('${k}',${q(o.ord)},'${o.match}',${q(JSON.stringify(o.undtagelser ?? []))})`).join(',')}`),
  `INSERT INTO scoreregler(kategori,ord,vaegt) VALUES${Object.entries(STANDARDVAEGTE).map(([k, v]) => `('vaegt','${k}',${v})`).join(',')}`,
  // Egne opslag fra før fase 3 vurderes også
  `INSERT INTO scanningskoe(opgave,noegle,naeste) VALUES('omregn','alle','2026-01-01T00:00:00.000Z')`,
], [
  // Version 0.3.1: højst én søgning i timen pr. ord
  `UPDATE soegeprofiler SET interval_min=60 WHERE interval_min<60`,
  `UPDATE scanningskoe SET interval_min=60 WHERE opgave='ord' AND interval_min<60`,
], [
  // Version 0.3.2: fast tidspunkt for hele scanningen. interval_min bruges ikke længere.
  // En søgning med mange svar tages i flere bidder, nyeste først: til = hvor den er nået til, top = det nyeste opslag i runden
  `ALTER TABLE scanningskoe ADD COLUMN til TEXT`,
  `ALTER TABLE scanningskoe ADD COLUMN top TEXT`,
  `ALTER TABLE scanningskoe ADD COLUMN sider INTEGER NOT NULL DEFAULT 0`,
], [
  // Fase 4: sager og mulige historier
  `ALTER TABLE sager ADD COLUMN opfoelgning TEXT`,
  `ALTER TABLE sagsforslag ADD COLUMN aendret TEXT`,
  `CREATE INDEX noter_sag ON noter(sag_id) WHERE sag_id IS NOT NULL`,
  `CREATE INDEX sag_fund_fund ON sag_fund(fund_id)`,
  `CREATE INDEX kontakt_sag ON kontaktpersoner(sag_id)`,
  `CREATE INDEX kontakt_fund ON kontaktpersoner(fund_id)`,
  // Se de fund igennem, der allerede er der
  `INSERT OR REPLACE INTO indstillinger VALUES('moenstre_venter','1')`,
], [
  // Version 0.4.1: der søges kun, når brugeren trykker Scan nu
  `INSERT OR REPLACE INTO indstillinger VALUES('scan_plan','aldrig')`,
  `UPDATE scanningskoe SET naeste='9999-12-31T00:00:00.000Z',til=NULL,top=NULL,sider=0 WHERE opgave IN('ord','konto')`,
], [
  // Fase 5: mellemlager, mens en sikkerhedskopi lægges ind
  `CREATE TABLE gendan_data(k TEXT NOT NULL,v TEXT NOT NULL)`,
]]

let klar: Promise<void> | null = null

/** Bringer databasen op på nyeste version. Koster én læsning pr. ny Worker-instans. */
export function sikrSkema(db: D1Database): Promise<void> {
  return (klar ??= migrer(db).catch(e => { klar = null; throw e }))
}

const version = async (db: D1Database) => {
  try { return (await db.prepare('SELECT max(version) v FROM skemaversion').first<number>('v')) ?? 0 }
  catch (e) { if (/no such table/i.test(String(e))) return 0; throw e }
}

export async function migrer(db: D1Database): Promise<void> {
  for (let v = await version(db); v < MIGRERINGER.length; v = await version(db)) {
    try {
      await db.batch([
        ...(v === 0 ? [db.prepare('CREATE TABLE skemaversion(version INTEGER PRIMARY KEY,koert TEXT NOT NULL)')] : []),
        db.prepare('INSERT INTO skemaversion VALUES(?,?)').bind(v + 1, new Date().toISOString()),
        ...MIGRERINGER[v].map(s => db.prepare(s)),
      ])
    } catch (e) {
      // En anden instans kan have kørt den samme migrering i mellemtiden
      if ((await version(db)) <= v) throw e
    }
  }
}
