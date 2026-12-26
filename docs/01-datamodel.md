# Datamodel

Cloudflare D1 (SQLite). Tider gemmes som ISO 8601 i UTC. 

## Principper

- **Tre slags data holdes adskilt.** `fund` er indhold fra platformene. `arbejde`, `noter`, `tags`, `sager` og `kontaktpersoner` er journalistens. Resten er drift.
- **Slettet hos kilden:** `tekst`, `overskrift`, `billede_url` og afsender tømmes, og `slettet_hos_kilden` udfyldes. Rækken og noterne bliver.
- **Oprydning:** Når et fund uden bogmærke, note, tag eller sag udløber, slettes rækken. Platform og ID gemmes i `huskede_id`, så det ikke dukker op igen.
- **Fund er unikke** på platform og platformens eget ID. Manuelle fund bruger den rensede adresse som ID, så samme link ikke kan gemmes to gange.
- **Status og bogmærke** er to felter. "Ny" beregnes ud fra `registreret` og tidspunktet for sidste besøg.
- **Platforme er data.** En ny platform kræver rækker i `platforme` og `kildetyper`, ikke ny kode.
- **Skemaversion** ligger i tabellen `skemaversion`. Workeren kører selv manglende migreringer.

## Skema

Skemaet ligger i `src/worker/skema.ts`, som er den eneste kilde. Ret aldrig i en udgivet migrering, men tilføj en ny.

I forhold til fase 0 er tilføjet `skemaversion`, `fund.afsender_url`, `soegetekst` på fund og noter (normaliseret til søgning) samt indekser til filtrene.

## Backup

JSON-filen indeholder alle journalistens tabeller, søgeprofiler, scoreregler, platforme, manuelle kilder og indstillinger samt adresse og ID på de fund, der har noter, tags, bogmærke eller sag. Sessioner, push-abonnementer, kø, log og hemmeligheder er aldrig med.
