# Datamodel

Cloudflare D1 (SQLite). Tider gemmes som ISO 8601 i UTC. 

## Principper

- **Tre slags data holdes adskilt.** `fund` er indhold fra platformene. `arbejde`, `noter`, `tags`, `sager` og `kontaktpersoner` er journalistens. Resten er drift.
- **Slettet hos kilden:** `tekst`, `overskrift`, `billede_url` og afsender tømmes, og `slettet_hos_kilden` udfyldes. Det sker først, når opslaget mangler to gange i træk (`fund.mangler`). Rækken og noterne bliver.
- **Oprydning:** Når et fund uden bogmærke, note, tag eller sag udløber, slettes rækken. Platform og ID gemmes i `huskede_id`, så det ikke dukker op igen. Det samme sker, når brugeren sletter et fund for altid. ID'et glemmes efter 180 dage.
- **Fund er unikke** på platform og platformens eget ID. Manuelle fund bruger den rensede adresse som ID, så samme link ikke kan gemmes to gange.
- **Status og bogmærke** er to felter. "Ny" beregnes ud fra `registreret` og tidspunktet for sidste besøg.
- **Platforme er data.** En ny platform kræver rækker i `platforme` og `kildetyper`, ikke ny kode.
- **Skemaversion** ligger i tabellen `skemaversion`. Workeren kører selv manglende migreringer.

## Skema

Skemaet ligger i `src/worker/skema.ts`, som er den eneste kilde. Ret aldrig i en udgivet migrering, men tilføj en ny.

I forhold til fase 0 er tilføjet `skemaversion`, `fund.afsender_url`, `soegetekst` på fund og noter (normaliseret til søgning) samt indekser til filtrene.

Fase 3 (migrering 3) tilføjer:

- `soegeprofiler.er_sted` og `steder_fra`: om profilen er et sted, og hvilke steder et emne er bundet til
- `scanningskoe.interval_min`: bruges ikke længere. Tidspunktet er fælles og ligger i indstillingen `scan_plan`
- `scanningskoe.til`, `top` og `sider` (migrering 5): hvor langt en opdelt søgning er nået
- `fund.link_titel`, `link_url` og `mangler`
- `fund_person`: hvilke personer et fund nævner
- seks søgeprofiler, signalord, institutioner og vægte som udgangspunkt

Fase 4 (migrering 6) tilføjer `sager.opfoelgning`, `sagsforslag.aendret` og indekser. `sagsforslag` har tilstandene `ny`, `afvist` og `samlet`. Indstillingerne `graenser`, `maaling_start`, `stigninger` og `moenstre_venter` hører til mønstrene. Noter og kontakter hører til enten et fund eller en sag.

Køen `scanningskoe` har fire slags opgaver: `ord` (søgning), `konto` (fulgt profil), `omregn` (ny vurdering efter ændrede regler) og `ryd` (oprydning én gang i timen).

## Backup

JSON-filen indeholder alle journalistens tabeller, søgeprofiler, scoreregler, platforme, manuelle kilder og indstillinger samt adresse og ID på de fund, der er arbejdet med. Opslag, brugeren selv har skrevet ind, er med i fuld længde. Sessioner, kø, log og hemmeligheder er aldrig med. Tabellen `gendan_data` (migrering 8) er kun i brug, mens en kopi lægges ind. `push_abonnementer` bruges ikke.
