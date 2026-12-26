# Testrapport

## Fase 1, 26. december 2026

| Nr. | Test | Resultat |
|---|---|---|
| 1 | Login, udløbet session, pause efter fem fejl, afvist ændring fra fremmed side | Bestået |
| 2 | Oprettelse af database, også når flere kald kommer samtidig | Bestået i Cloudflares lokale miljø |
| 3 | Demoen kalder aldrig serveren og slettes helt med ét klik | Bestået |
| 4 | Status, bogmærke, noter, emneord og dato overlever genindlæsning. Fortryd af ét og mange fund | Bestået |
| 5 | Feedet beholder sin placering, når sidepanelet lukkes | Bestået |
| 6 | Første udgivelse via Cloudflare uden terminal | **Ikke gennemført.** Udføres af brugeren efter `LAESMIG.md` |
| 7 | Genkendelse af links fra platformene, inkl. mobiladresser, sporing og farlige links | Bestået |
| 12 | Næstved, Naestved og NÆSTVED er ens i søgning | Bestået |
| 14 | Forklaringens tal går op i scoren | Bestået på demodata |
| 28 | 1440, 1024 og 390 px, lys og mørk, uden vandret rulning eller scriptfejl | Bestået i Chromium |
| – | Server og demo giver samme resultat i alle visninger og filtre | Bestået |
| – | Netfejl under en ændring ruller tilbage | Bestået |
| – | CPU-tid og databaseforbrug på Cloudflare | **Ikke gennemført.** Kræver udgivelse |
| – | Safari, iPhone, Firefox og skærmlæser | **Ikke gennemført** |

45 automatiske tests køres med `npm test`. Browsertesten (25 trin) blev kørt med Playwright mod en lokal Cloudflare-server og ligger ikke i repoet.

Fundet og rettet undervejs: Esc lukkede værktøjstippet i stedet for vinduet, vandret rulning på mobil og en opfølgningsdato, der blev regnet i UTC.
