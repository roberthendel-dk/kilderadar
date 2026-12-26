# Testrapport

## Fase 5, 26. december 2026

| Nr. | Test | Resultat |
|---|---|---|
| 23 | CSV, JSON og Excel med æøå og celler, der starter med `=` | Bestået. Excel-filen er åbnet med openpyxl og LibreOffice, ikke med Excel |
| 24 | Kopi, flet, erstat og afvisning af ødelagt fil | Bestået |
| – | En tømt database bliver som før efter gendannelse | Bestået |
| – | Kopien har hverken hemmeligheder eller tekst fra Bluesky | Bestået |
| – | Et farligt link i en ændret kopi kommer ikke ind | Bestået |
| – | Teksten hentes igen fra Bluesky | Bestået mod efterligning |
| – | Kopi med 3.000 noter | Bestået i Cloudflares lokale miljø |
| – | Kan installeres, åbner uden net og kommer selv tilbage | Bestået i Chromium |
| – | Fund og noter gemmes ikke på enheden | Bestået |
| 26 | Notifikationer | Udgår (B-50) |
| – | Installation og filer på en rigtig iPhone | **Ikke gennemført** |
| 19 | CPU-tid på Cloudflare | **Ikke gennemført** |
| – | Safari, Firefox og skærmlæser | **Ikke gennemført** |

191 automatiske tests. Browsertest for fase 1 til 5 er kørt uden fejl.

## Version 0.4.1, 26. december 2026

Der søges kun med Scan nu (B-38, B-40 og B-49). 173 automatiske tests og browsertest af fase 3 og 4 er bestået. Det er testet, at Cron ikke kalder Bluesky i fem døgn uden klik, at en afbrudt scanning gøres færdig, og at en søgning efter en pause henter alt siden sidst. Afprøvet mod en efterligning af Bluesky.

## Fase 4, 26. december 2026

| Nr. | Test | Resultat |
|---|---|---|
| 21 | Tre afsendere giver et forslag. Tre genopslag af samme tekst gør ikke | Bestået |
| 22 | "Usædvanlig stigning" er skjult de første 14 dage | Bestået |
| – | Én ivrig afsender, gamle og irrelevante opslag giver ikke forslag | Bestået |
| – | Forslag på tværs af Bluesky og egne opslag | Bestået |
| – | Afvis, fortryd, samling i sag og nye opslag om en samlet sag | Bestået |
| – | Sager med noter, kontakter, dato og links. Sletning af en sag bevarer opslagene | Bestået |
| – | Statistik efter dansk dag | Bestået |
| – | Server og demo finder de samme steder | Bestået |
| – | Opgradering med bevarede data | Bestået i Cloudflares lokale miljø |
| 28 | 1440, 1024 og 390 px, lys og mørk | Bestået i Chromium |
| – | Forslag på rigtige opslag. Om grænserne passer til virkeligheden | **Ikke gennemført.** Kræver flere fund |
| 19 | CPU-tid på Cloudflare | **Ikke gennemført** |
| – | Safari, iPhone, Firefox og skærmlæser | **Ikke gennemført** |

170 automatiske tests. Browsertest for fase 1 til 4 er kørt uden fejl.

## Version 0.3.2, 26. december 2026

Automatisk søgning hver dag kl. 6, valg af tidspunkt og bladring tilbage ved mange opslag (B-38 og B-39). 138 automatiske tests er bestået, herunder skift til sommer- og vintertid og 140 opslag på ét ord. Bladringen er kun prøvet mod en efterligning af Bluesky.

## Version 0.3.1, 26. december 2026

Højst én automatisk søgning i timen pr. ord (B-38). 132 automatiske tests og browsertesten for fase 3 er bestået. Brugeren har bekræftet login og en prøvesøgning på det rigtige Bluesky (test 20, med login).

## Fase 3, 26. december 2026

Bluesky er afprøvet mod en lokal efterligning, der svarer i samme format. Det rigtige Bluesky blev først afprøvet efter udgivelsen, se ovenfor.

| Nr. | Test | Resultat |
|---|---|---|
| 11 | "køb" rammer ikke "København". "lukning*" rammer "lukningstruet" | Bestået |
| 12 | Næstved, Naestved og NÆSTVED er ens | Bestået |
| 13 | Flertydige ord med og uden støtteord | Bestået |
| 14 | Scoren går op i forklaringens tal og er mellem 0 og 100 | Bestået |
| 15 | Svar fra Bluesky: normalt, tomt, forkert login, udløbet session, 429, nedbrud og ændret format | Bestået mod efterligning |
| 16 | En afbrudt kørsel hverken taber eller fordobler fund | Bestået |
| 17 | Pause ved 95 % og genstart næste døgn | Bestået |
| 18 | Et slettet opslag tømmes, og noten bliver | Bestået |
| 19b | Hele navnet kræves. Flertydige navne kræver støtteord | Bestået |
| – | Sletning for altid af ét og flere fund. Scanningen henter dem ikke igen | Bestået |
| – | HTML i et opslag vises som tekst | Bestået |
| – | Opgradering fra fase 2 med bevarede data | Bestået i Cloudflares lokale miljø |
| 28 | 1440, 1024 og 390 px, lys og mørk | Bestået i Chromium |
| 19 | CPU-tid på Cloudflare | **Ikke gennemført.** Kræver udgivelse |
| 20 | Søgning på det rigtige Bluesky | **Ikke gennemført.** Kræver brugerens konto |
| – | Safari, iPhone, Firefox og skærmlæser | **Ikke gennemført** |

131 automatiske tests. Browsertest for fase 1, 2 og 3 er kørt uden fejl.

## Fase 2, 26. december 2026

| Nr. | Test | Resultat |
|---|---|---|
| 6 | Første udgivelse via Cloudflare uden terminal | Bestået af brugeren. Login og lagring virker i Chrome på Mac |
| 7 | Genkendelse af platform og kildetype, egne platforme, lister med blandede links | Bestået |
| 8 | Rækkefølge, forsinkelse, hverdage og døgnskift ved dansk midnat og sommertid | Bestået |
| 9 | En kilde bliver ikke set af kun at blive åbnet. Den åbnede kilde huskes efter genindlæsning | Bestået |
| 10 | Søgegenveje bygger den rigtige adresse | Bestået |
| 10 | Søgegenveje på de rigtige platforme, computer og iPhone | **Ikke gennemført.** Kræver login på platformene |
| 19a | Personer: tilføj, indsæt liste, ret, slet, læg profil på runden | Bestået |
| – | Opgradering af database fra version 0.1 med bevarede data | Bestået |
| 28 | 1440, 1024 og 390 px, lys og mørk | Bestået i Chromium |
| – | Safari, iPhone, Firefox, skærmlæser og CPU-tid på Cloudflare | **Ikke gennemført** |

85 automatiske tests. Begge browsertest (fase 1 og 2) er kørt.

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
