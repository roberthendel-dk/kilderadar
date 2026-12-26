# Datamodel

Cloudflare D1 (SQLite). Tider gemmes som ISO 8601 i UTC. Skemaet er kørt igennem i SQLite i fase 0 og bliver til migrering `0001` i fase 1.

## Principper

- **Tre slags data holdes adskilt.** `fund` er indhold fra platformene. `arbejde`, `noter`, `tags`, `sager` og `kontaktpersoner` er journalistens. Resten er drift.
- **Slettet hos kilden:** `tekst`, `overskrift`, `billede_url` og afsender tømmes, og `slettet_hos_kilden` udfyldes. Rækken og noterne bliver.
- **Oprydning:** Når et fund uden bogmærke, note, tag eller sag udløber, slettes rækken. Platform og ID gemmes i `huskede_id`, så det ikke dukker op igen.
- **Fund er unikke** på platform og platformens eget ID. Manuelle fund bruger den rensede adresse som ID, så samme link ikke kan gemmes to gange.
- **Status og bogmærke** er to felter. "Ny" beregnes ud fra `registreret` og tidspunktet for sidste besøg.
- **Platforme er data.** En ny platform kræver rækker i `platforme` og `kildetyper`, ikke ny kode.
- **Skemaversion** styres af Wranglers egen migreringstabel, så promptens `skemaversion` ikke laves som separat tabel.

## Skema

```sql
CREATE TABLE platforme(id TEXT PRIMARY KEY,navn TEXT NOT NULL,ikon TEXT,farve TEXT,soegeskabelon TEXT,egen INTEGER NOT NULL DEFAULT 0,sortering INTEGER);
CREATE TABLE kildetyper(id INTEGER PRIMARY KEY,platform_id TEXT NOT NULL REFERENCES platforme(id) ON DELETE CASCADE,navn TEXT NOT NULL,UNIQUE(platform_id,navn));
-- Hentet eller indsat indhold. Kan tømmes, uden at "arbejde" berøres
CREATE TABLE fund(id INTEGER PRIMARY KEY,platform_id TEXT NOT NULL REFERENCES platforme(id),ekstern_id TEXT NOT NULL,url TEXT NOT NULL,traad_url TEXT,
 afsender_id TEXT,afsender_navn TEXT,afsender_handle TEXT,forum TEXT,overskrift TEXT,tekst TEXT,billede_url TEXT,sprog TEXT,offentliggjort TEXT,registreret TEXT NOT NULL,
 svar INTEGER,reaktioner INTEGER,delinger INTEGER,opdateret TEXT,manuel INTEGER NOT NULL DEFAULT 0,slettet_hos_kilden TEXT,score INTEGER,score_forklaring TEXT,hoej_aktivitet INTEGER NOT NULL DEFAULT 0,tekst_hash TEXT,UNIQUE(platform_id,ekstern_id));
CREATE INDEX fund_registreret ON fund(registreret DESC);
-- Journalistens arbejde
CREATE TABLE arbejde(fund_id INTEGER PRIMARY KEY REFERENCES fund(id) ON DELETE CASCADE,status TEXT NOT NULL DEFAULT 'ulaest' CHECK(status IN('ulaest','laest','interessant','opfoelgning','research','artikelide','publiceret','irrelevant','arkiveret')),gemt INTEGER NOT NULL DEFAULT 0,opfoelgning TEXT,aendret TEXT NOT NULL);
CREATE INDEX arbejde_status ON arbejde(status,aendret DESC);
CREATE INDEX arbejde_gemt ON arbejde(aendret DESC) WHERE gemt=1;
CREATE TABLE noter(id INTEGER PRIMARY KEY,fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,sag_id INTEGER REFERENCES sager(id) ON DELETE CASCADE,tekst TEXT NOT NULL,oprettet TEXT NOT NULL,aendret TEXT NOT NULL,CHECK((fund_id IS NULL)<>(sag_id IS NULL)));
CREATE TABLE tags(id INTEGER PRIMARY KEY,navn TEXT NOT NULL UNIQUE COLLATE NOCASE);
CREATE TABLE fund_tags(fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,tag_id INTEGER REFERENCES tags(id) ON DELETE CASCADE,PRIMARY KEY(fund_id,tag_id)) WITHOUT ROWID;
CREATE TABLE sager(id INTEGER PRIMARY KEY,titel TEXT NOT NULL,status TEXT NOT NULL,oprettet TEXT NOT NULL,aendret TEXT NOT NULL);
CREATE TABLE sag_fund(sag_id INTEGER REFERENCES sager(id) ON DELETE CASCADE,fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,PRIMARY KEY(sag_id,fund_id)) WITHOUT ROWID;
CREATE TABLE sagsforslag(id INTEGER PRIMARY KEY,noegle TEXT NOT NULL UNIQUE,begrundelse TEXT NOT NULL,fund_ider TEXT NOT NULL,uafhaengige INTEGER NOT NULL,tilstand TEXT NOT NULL DEFAULT 'ny',oprettet TEXT NOT NULL);
CREATE TABLE kontaktpersoner(id INTEGER PRIMARY KEY,sag_id INTEGER REFERENCES sager(id) ON DELETE CASCADE,fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,navn TEXT NOT NULL,rolle TEXT,telefon TEXT,mail TEXT);
-- Søgning
CREATE TABLE soegeprofiler(id INTEGER PRIMARY KEY,navn TEXT NOT NULL,beskrivelse TEXT,farve TEXT NOT NULL,ikon TEXT,aktiv INTEGER NOT NULL DEFAULT 1,sprog TEXT DEFAULT 'da',interval_min INTEGER NOT NULL DEFAULT 15,min_reaktioner INTEGER NOT NULL DEFAULT 0,notifikation TEXT,sortering INTEGER);
CREATE TABLE noegleord(id INTEGER PRIMARY KEY,profil_id INTEGER NOT NULL REFERENCES soegeprofiler(id) ON DELETE CASCADE,ord TEXT NOT NULL,rolle TEXT NOT NULL CHECK(rolle IN('mindst_et','ogsaa','stoette','ikke')),match TEXT NOT NULL DEFAULT 'helt_ord' CHECK(match IN('helt_ord','starter_med','frase')),flertydigt INTEGER NOT NULL DEFAULT 0,undtagelser TEXT);
CREATE TABLE personer(id INTEGER PRIMARY KEY,navn TEXT NOT NULL,navneformer TEXT,rolle TEXT,parti TEXT,kommune TEXT,flertydigt INTEGER NOT NULL DEFAULT 0,aktiv INTEGER NOT NULL DEFAULT 1,kilde_url TEXT,kontrolleret TEXT);
CREATE TABLE person_profiler(id INTEGER PRIMARY KEY,person_id INTEGER NOT NULL REFERENCES personer(id) ON DELETE CASCADE,platform_id TEXT NOT NULL REFERENCES platforme(id),url TEXT NOT NULL,UNIQUE(person_id,url));
CREATE TABLE overvaagede_konti(id INTEGER PRIMARY KEY,person_profil_id INTEGER REFERENCES person_profiler(id) ON DELETE CASCADE,kun_match INTEGER NOT NULL DEFAULT 1,profil_id INTEGER REFERENCES soegeprofiler(id) ON DELETE CASCADE,ekstern_id TEXT NOT NULL,navn TEXT,tilstand TEXT NOT NULL DEFAULT 'foelg' CHECK(tilstand IN('foelg','ignorer')));
CREATE TABLE fund_match(fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,profil_id INTEGER REFERENCES soegeprofiler(id) ON DELETE CASCADE,ord TEXT NOT NULL,PRIMARY KEY(profil_id,fund_id,ord)) WITHOUT ROWID;
CREATE TABLE scoreregler(id INTEGER PRIMARY KEY,kategori TEXT NOT NULL,ord TEXT,match TEXT,undtagelser TEXT,vaegt INTEGER);
CREATE TABLE aktivitet(fund_id INTEGER REFERENCES fund(id) ON DELETE CASCADE,maalt TEXT,svar INTEGER,reaktioner INTEGER,delinger INTEGER,PRIMARY KEY(fund_id,maalt)) WITHOUT ROWID;
-- Manuel runde
CREATE TABLE manuelle_kilder(id INTEGER PRIMARY KEY,person_profil_id INTEGER REFERENCES person_profiler(id) ON DELETE SET NULL,kildetype_id INTEGER NOT NULL REFERENCES kildetyper(id),navn TEXT NOT NULL,url TEXT NOT NULL UNIQUE,omraade TEXT,kategori TEXT,prioritet INTEGER NOT NULL DEFAULT 2,medlemmer INTEGER,hyppighed_dage INTEGER NOT NULL DEFAULT 1,naeste TEXT,noter TEXT,aktiv INTEGER NOT NULL DEFAULT 1);
CREATE INDEX kilder_naeste ON manuelle_kilder(naeste) WHERE aktiv=1;
CREATE TABLE gennemgange(id INTEGER PRIMARY KEY,kilde_id INTEGER NOT NULL REFERENCES manuelle_kilder(id) ON DELETE CASCADE,tidspunkt TEXT NOT NULL,resultat TEXT NOT NULL CHECK(resultat IN('gennemgaaet','sprunget_over')));
CREATE INDEX gennemgange_tid ON gennemgange(tidspunkt);
-- Drift
CREATE TABLE scanningskoe(id INTEGER PRIMARY KEY,opgave TEXT NOT NULL,noegle TEXT NOT NULL,naeste TEXT NOT NULL,laast_til TEXT,forsoeg INTEGER NOT NULL DEFAULT 0,seneste_id TEXT,UNIQUE(opgave,noegle));
CREATE INDEX koe_naeste ON scanningskoe(naeste);
CREATE TABLE scanningslog(id INTEGER PRIMARY KEY,start TEXT NOT NULL,slut TEXT,resultat TEXT NOT NULL,soegninger INTEGER,nye INTEGER,fejl TEXT);
CREATE TABLE kvoteforbrug(dag TEXT,ressource TEXT,antal INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(dag,ressource)) WITHOUT ROWID;
CREATE TABLE huskede_id(platform_id TEXT,ekstern_id TEXT,slettet TEXT NOT NULL,PRIMARY KEY(platform_id,ekstern_id)) WITHOUT ROWID;
CREATE TABLE sessioner(token_hash TEXT PRIMARY KEY,oprettet TEXT NOT NULL,udloeber TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE loginforsoeg(klient_hmac TEXT PRIMARY KEY,antal INTEGER NOT NULL,laast_til TEXT) WITHOUT ROWID;
CREATE TABLE push_abonnementer(endpoint TEXT PRIMARY KEY,enhed TEXT,oprettet TEXT NOT NULL);
CREATE TABLE indstillinger(noegle TEXT PRIMARY KEY,vaerdi TEXT NOT NULL) WITHOUT ROWID;
```

## Backup

JSON-filen indeholder alle journalistens tabeller, søgeprofiler, scoreregler, platforme, manuelle kilder og indstillinger samt adresse og ID på de fund, der har noter, tags, bogmærke eller sag. Sessioner, push-abonnementer, kø, log og hemmeligheder er aldrig med.
