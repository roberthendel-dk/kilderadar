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
src/worker/         api, login, planlægger
src/worker/kilder/  bluesky.ts og fælles interface
src/faelles/        normalisering, match, score, linkgenkendelse (ren kode med tests)
tests/  docs/  mockups/
```

`src/faelles/` bruges af både Worker, browser og demo. Derfor giver "Prøv profilen" samme resultat som en rigtig scanning.

## Scanning

1. Søgeord fra alle aktive profiler normaliseres og samles, så ens ord kun søges én gang.
2. Hvert minut tager Workeren op til 3 forfaldne søgninger og låser dem i 2 minutter. Afbrydes kørslen, udløber låsen, og opgaven tages igen.
3. Hvert svar matches mod alle profiler. Nye fund gemmes i én samlet skrivning. Dubletter afvises af databasen.
4. Det fjerde kald opdaterer reaktioner og finder slettede opslag for nyere fund.
5. Midlertidige fejl giver nyt forsøg efter 1, 5 og 15 minutter. `Retry-After` går forud. Ved ugyldigt login standses scanningen, og fejlen vises.

**Match:** Teksten normaliseres én gang (små bogstaver, æ/ø/å) og deles i ord. Hele ord slås op direkte, præfikser og fraser sammenlignes med almindelig tekstsøgning. Ingen regulære udtryk pr. søgeord, se B-03.

**Interval:** `maks(15, (søgeord + navne + fulgte Bluesky-profiler) / 3)` minutter. Hvert navn og hver fulgt profil koster ét kald pr. runde. Appen viser det nye interval, før en person gemmes.

## Kvotebudget pr. døgn

Skøn. De faktiske tal måles i fase 3.

| Ressource | Grænse | Beregning | Skøn | Andel |
|---|---:|---|---:|---:|
| Worker-kald | 100.000 | 1.440 fra Cron og ca. 2.000 fra appen | 3.440 | 3 % |
| Udgående kald pr. kørsel | 50 | 3 søgninger, 1 opdatering, evt. fornyet login | 5 | 10 % |
| D1 skrevne rækker | 100.000 | ca. 10 pr. minut til kø og tællere, 200 fund à 15 rækker, 4.000 aktivitetsmålinger | 21.400 | 21 % |
| D1 læste rækker | 5.000.000 | ca. 300 pr. minut og 300 visninger à 500 | 582.000 | 12 % |
| Bluesky-kald | ingen fast daglig grænse, 3.000 pr. 5 min. | 4 pr. minut | 5.760 | under 1 % |
| Bluesky-login | 300 | Sessionen genbruges | under 5 | under 2 % |

Ved 80 % vises en advarsel. Ved 95 % standser scanningen til kl. 00.00 UTC, så appen stadig kan bruges til at læse og skrive noter.

## Login

Browseren sender adgangsnøglen én gang. Workeren sammenligner hash, opretter en tilfældig session og sætter en `HttpOnly`-, `Secure`- og `SameSite=Lax`-cookie. Ændringer kræver desuden korrekt `Origin` og en egen header. Fem forkerte forsøg giver 15 minutters pause.

## Hemmeligheder

`ADGANGSNOEGLE_HASH`, `BLUESKY_BRUGER`, `BLUESKY_APP_ADGANGSKODE` og `VAPID_PRIVAT`. De oprettes i Cloudflares brugerflade. I fase 1 bruges kun `ADGANGSNOEGLE_HASH`.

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
