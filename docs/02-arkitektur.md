# Arkitektur

```
Browser (React, PWA) ──► Worker ──► D1
   demolag i IndexedDB      ├─ /api/*      kræver session
                            ├─ scheduled   hvert minut ──► Bluesky
                            └─ statiske filer
```

Én Worker, én database og én Cron Trigger. Alt ligger i ét repo.

```
src/web/            brugerflade
src/worker/         api, login, bluesky.ts (klient), scan.ts (kø og kørsel), profiler.ts, taeldb.ts (forbrug)
src/faelles/        normalisering, regler og score, linkgenkendelse (ren kode med tests)
tests/  docs/  mockups/
```

`src/faelles/` bruges af både Worker, browser og demo. Derfor giver "Prøv profilen" samme resultat som en rigtig scanning.

## Scanning

1. Søgeord fra alle aktive profiler normaliseres og samles, så ens ord kun søges én gang.
2. Hvert minut tager Workeren op til 3 forfaldne søgninger og låser dem i 2 minutter. Afbrydes kørslen, udløber låsen, og opgaven tages igen.
3. Hvert svar matches mod alle profiler. Nye fund gemmes i én samlet skrivning. Dubletter afvises af databasen.
4. Et ekstra kald opdaterer reaktioner og finder slettede opslag for nyere fund.
   Er der ændret i profiler, personer eller vægte, vurderes de seneste 90 dages fund på ny i små portioner.
5. Midlertidige fejl giver nyt forsøg efter 1, 5 og 15 minutter. `Retry-After` går forud. Ved ugyldigt login vises fejlen, og der prøves først igen efter en halv time.

**Match:** Teksten normaliseres én gang (små bogstaver, æ/ø/å) og deles i ord. Hele ord slås op direkte, præfikser og fraser sammenlignes med almindelig tekstsøgning. Ingen regulære udtryk pr. søgeord, se B-03.

**Tidspunkt:** `scan_plan` er `aldrig` (kun Scan nu, standard), `dag` (kl. 6 dansk tid) eller `time`. Med `aldrig` kalder Cron kun Bluesky for at gøre en påbegyndt scanning færdig. Opgaverne bliver forfaldne på samme tid og tages 3 i minuttet. 26 søgninger tager derfor cirka 10 minutter. Flere ord, personer eller mange opslag forlænger det.

**Mange opslag:** Der hentes 25 ad gangen, nyeste først. Er der flere, husker opgaven, hvor langt den er nået (`til`), og fortsætter i næste trin.

**Scan nu** gør alle søgninger forfaldne med det samme og kan bruges hvert 5. minut. Browseren viser fremdriften.

## Eksport og sikkerhedskopi

Databasen samler svaret som JSON, og Workeren sender det videre uden at læse det. Regneark dannes i browseren (`src/faelles/eksport.ts`). En kopi kontrolleres i browseren (`src/faelles/kopi.ts`), deles i bidder under 2 MB og lægges ind med SQL i én transaktion (`src/worker/kopi.ts`). Det sparer regnetid i Workeren.

## Mulige historier

`src/faelles/moenstre.ts` indeholder reglerne og bruges af både Worker og demo. Når scanningen er færdig, sættes `moenstre_venter`, og næste ledige Cron-trin finder grupper af sted og emne med SQL, frasorterer kopier og gemmer forslag. Efter **Scan nu** og **Gem et opslag** beder browseren om det med det samme.

## Kvotebudget pr. døgn

Skøn fra fase 0. Appen viser dagens faktiske forbrug under Integrationer.

Målt lokalt i fase 3 med 26 søgninger og ingen nye fund: ca. 15 skrevne og 86 læste rækker pr. kørsel med tre søgninger og ca. 4 skrevne og 60 læste rækker pr. kørsel uden søgninger. Dengang med runde hvert 15. minut svarede det til omkring 15.000 skrevne og 120.000 læste rækker i døgnet, før nye fund og brug af appen. Det er ikke målt på Cloudflare.

| Ressource | Grænse | Beregning | Skøn | Andel |
|---|---:|---|---:|---:|
| Worker-kald | 100.000 | 1.440 fra Cron og ca. 2.000 fra appen | 3.440 | 3 % |
| Udgående kald pr. kørsel | 50 | 3 søgninger, 1 opdatering, evt. fornyet login | 5 | 10 % |
| D1 skrevne rækker | 100.000 | ca. 10 pr. minut til kø og tællere, 200 fund à 15 rækker, 4.000 aktivitetsmålinger | 21.400 | 21 % |
| D1 læste rækker | 5.000.000 | ca. 300 pr. minut og 300 visninger à 500 | 582.000 | 12 % |
| Bluesky-kald | ingen fast daglig grænse, 3.000 pr. 5 min. | 4 pr. minut | 5.760 | under 1 % |
| Bluesky-login | 300 | Sessionen genbruges | under 5 | under 2 % |

Ved 95 % standser scanningen til kl. 00.00 UTC, så appen stadig kan bruges til at læse og skrive noter.

## Login

Browseren sender adgangsnøglen én gang. Workeren sammenligner hash, opretter en tilfældig session og sætter en `HttpOnly`-, `Secure`- og `SameSite=Lax`-cookie. Ændringer kræver desuden korrekt `Origin` og en egen header. Fem forkerte forsøg giver 15 minutters pause.

## Hemmeligheder

`ADGANGSNOEGLE_HASH`, `BLUESKY_BRUGER` og `BLUESKY_APP_ADGANGSKODE`. De oprettes i Cloudflares brugerflade.

## Udgivelse

Cloudflare henter fra GitHub ved push til `main`. Byg: `npm run build`. Udgiv: `npx wrangler deploy`. Databasen oprettes ved første udgivelse og bringes op på nyeste version ved første kald.

## To datalag

`src/web/lager/lager.ts` beskriver alt, hvad brugerfladen må gøre med data. `api.ts` taler med serveren, `demo.ts` med browserens IndexedDB. Ingen af dem kender den anden. En test sammenligner deres resultater i alle visninger og filtre.

## Fravalgt

| Mulighed | Hvorfor ikke |
|---|---|
| Blueskys samlede datastrøm | Kræver en vedvarende forbindelse og mere CPU, end gratisplanen giver |
| Cloudflare Queues | En tabel er nok til én bruger og er lettere at fejlsøge |
| Selvvalgt adgangskode | Forsvarlig hashing er for tung til 10 ms |
