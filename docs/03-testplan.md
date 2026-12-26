# Testplan

**A** = automatisk, **M** = manuel. Resultater skrives i `docs/testrapport.md` som bestået, ikke bestået eller ikke gennemført.

| Nr. | Fase | Test | Type |
|---|---|---|---|
| 1 | 1 | Login, udløbet session, pause efter fem fejl, afvist ændring fra fremmed side | A |
| 2 | 1 | Migrering af tom og eksisterende database | A |
| 3 | 1 | Demo skriver aldrig til API'et og slettes helt med ét klik | A |
| 4 | 1 | Status, bogmærke, noter og fortryd overlever genindlæsning | A |
| 5 | 1 | Feedet beholder sin placering, når sidepanelet lukkes | A |
| 6 | 1 | Første udgivelse via Cloudflare uden terminal | M |
| 7 | 2 | Genkendelse af links fra alle platforme, inkl. mobiladresser og ukendte sider | A |
| 8 | 2 | Rækkefølge, forsinkelse og fremdrift hen over midnat og sommertid | A |
| 9 | 2 | En kilde bliver ikke gennemgået af kun at blive åbnet | A |
| 10 | 2 | Søgegenveje på alle platforme, computer og iPhone | M |
| 11 | 3 | "køb" rammer ikke "København", "lukning*" rammer "lukningstruet" | A |
| 12 | 3 | Næstved, Naestved og NÆSTVED er ens | A |
| 13 | 3 | Flertydige ord med og uden støtteord | A |
| 14 | 3 | Score går op i forklaringens tal og holder sig mellem 0 og 100 | A |
| 15 | 3 | Bluesky-svar: normalt, tomt, 401, 429, 5xx, timeout, ændret format | A |
| 16 | 3 | Afbrudt kørsel hverken taber eller fordobler fund | A |
| 17 | 3 | Pause ved 95 % og genstart efter nulstilling | A |
| 18 | 3 | Opslag slettet hos kilden tømmes, noten bliver | A |
| 19 | 3 | CPU-tid under 10 ms på Cloudflare, også efter kold start | M |
| 19a | 2 | Personer: tilføj, indsæt liste, slå fra, slet. Profil lægges på runden | A |
| 19b | 3 | Fuldt navn rammer, efternavn alene gør ikke. Flertydigt navn kræver støtteord | A |
| 20 | 3 | Søgning på Bluesky med og uden login | M |
| 21 | 4 | Tre afsendere giver forslag. Tre genopslag af samme tekst gør ikke | A |
| 22 | 4 | "Usædvanlig stigning" er skjult de første 14 dage | A |
| 23 | 5 | CSV, JSON og Excel med æøå og celler, der starter med `=` | A |
| 24 | 5 | Backup, gendannelse med flet og erstat, afvisning af ødelagt fil | A |
| 25 | 5 | Stilleperiode hen over midnat | A |
| 26 | 5 | Notifikation på iPhone fra hjemmeskærmen | M |
| 27 | 6 | 10.000 fund, 50 søgeord og 100 kilder | A |
| 28 | 6 | Skærmbilleder i 1440, 1024 og 390 px, lys og mørk | A |
| 29 | 6 | Tastatur, skærmlæser og kontrast efter WCAG AA | A og M |

## Udført i fase 0

| Test | Resultat |
|---|---|
| Skemaet oprettes i SQLite, dubletter afvises, noter bevares, når indhold tømmes | Bestået |
| Skitsen i 1440, 1024 og 390 px uden vandret rulning eller scriptfejl | Bestået i Chromium |
| Filter, søgning, fortryd, sidepanel, runde, linkgenkendelse og søgeord i skitsen | Bestået i Chromium |
| CPU-tid for match | Målt lokalt i Node, ikke på Cloudflare |
| Safari, iPhone, skærmlæser | Ikke gennemført |
