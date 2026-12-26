# Beslutninger

Går forud for prompten og kravspecifikationen. Status efter fase 5, 26. december 2026.

## Kontrollerede forudsætninger

| Emne | Fund | Kilde | Sikkerhed |
|---|---|---|---|
| Workers Free | 100.000 forespørgsler pr. dag, 10 ms CPU pr. kald (også Cron), 50 udgående kald pr. kørsel, 5 Cron Triggers pr. konto | developers.cloudflare.com/workers/platform/limits | Officiel |
| Statiske filer | Gratis og uden loft over antal forespørgsler | developers.cloudflare.com/workers/platform/pricing | Officiel |
| D1 Free | 5 mio. læste og 100.000 skrevne rækker pr. dag, 500 MB pr. database, 10 databaser, 7 dages Time Travel, 100 parametre pr. forespørgsel | developers.cloudflare.com/d1/platform (pricing og limits) | Officiel |
| Over grænsen på D1 | Forespørgsler fejler til kl. 00.00 UTC. De udløser ikke betaling | Samme | Officiel |
| Workers Builds | 3.000 byggeminutter pr. måned, én samtidig bygning | developers.cloudflare.com/workers/ci-cd/builds | Officiel |
| Bluesky, login | 30 nye logins pr. 5 minutter og 300 pr. dag pr. konto | docs.bsky.app, rate limits | Officiel |
| Bluesky, kald | 3.000 pr. 5 minutter pr. IP på kontoens server. AppView har ingen offentliggjorte tal | Samme | Officiel |
| Bluesky, søgning uden login | Flere kilder melder om 403. Officiel endpointside kunne ikke læses | github.com/bluesky-social/bsky-docs/issues/332 | Omgået med B-27. Appen logger altid ind |
| Bluesky, vilkår | Ingen særskilte regler om automatisk adgang fundet i brugervilkårene | bsky.social/about/support/tos | Officiel, men fuld gennemlæsning udestår |
| Reddit | Ingen nye API-ansøgninger efter 31. oktober 2026. Resten lukker i marts 2027 | TechRepublic m.fl. | Sekundære, enslydende kilder |

## Beslutninger

- **B-01 Kun Bluesky scannes automatisk.** YouTube er fravalgt af brugeren. Reddit er ikke muligt. Begge kan bruges manuelt.
- **B-02 Den manuelle runde er platformuafhængig.** Platforme og kildetyper er rækker i databasen.
- **B-03 Ingen regulære udtryk pr. søgeord i scanningen.** En lokal måling (Node 22, 3 svar med 25 opslag, 60 regler) gav 33–45 ms ved første kørsel med regulære udtryk mod 5–6 ms med normalisering og ordopslag. Grænsen er 10 ms. Tallene er en indikation og ikke målt på Cloudflare.
- **B-04 Én Cron Trigger hvert minut** med højst 3 søgninger og 1 opdateringskald.
- **B-05 Scanningsinterval beregnes og vises ærligt.** Se B-38 for intervallet.
- **B-06 Adgangsnøgle på 128 bit** i stedet for adgangskode. Kun hash af nøglen gemmes.
- **B-07 Scoren beregnes i Workeren ved registrering.** Ved ændrede vægte genberegnes den i små portioner via køen.
- **B-08 Hentet indhold og eget arbejde ligger i hver sin tabel,** så et slettet opslag kan tømmes, uden at noter forsvinder.
- **B-09 Udgår.** Se B-50.
- **B-10 Demodata ligger i browseren** og har ingen vej til databasen.
- **B-11 Et besøg er slut efter 30 minutter uden aktivitet.** "Nye fund" tæller fra seneste afsluttede besøg.
- **B-12 Manuelt gemte fund uden tekst får ingen score.** De vises med "Ikke vurderet".
- **B-13 Radaren er scorens symbol.** Tre buer viser sted, signalord og aktivitet. Tallet og forklaringen står altid ved siden af.
- **B-14 Skitsen er én klikbar fil** med alle seks skærme, så den kan prøves på telefon og computer.
- **B-15 Personliste, som brugeren selv styrer.** Under Indstillinger ligger *Personer* med navn, andre navneformer, rolle, parti, kommune og profiler på alle platforme. Personer kan tilføjes enkeltvis, indsættes som liste, slås fra og slettes. Listen er tom fra start.
  - **Navnet** bruges som søgeord og match i scoren. Som standard kræves det fulde navn. Almindelige navne kan markeres som flertydige og kræver så et støtteord, fx "byråd" eller kommunens navn.
  - **Bluesky-profiler** kan følges automatisk. Brugeren vælger alle opslag eller kun dem, der matcher en søgeprofil.
  - **Profiler på andre platforme** kan med ét klik lægges på den manuelle runde. Intet hentes automatisk.
  - Listen er til personer med en offentlig rolle. Det står i brugerfladen.
- **B-16 Kun Næstved og Faxe fra start.**
- **B-17 Databasen opretter og opdaterer sig selv.** Cloudflare opretter D1 ved første udgivelse, og Workeren kører manglende migreringer ved første kald. Hver migrering er én transaktion. Det erstatter migrering som et trin i udgivelsen og fjerner behovet for et database-ID og særlige rettigheder.
- **B-18 "Gem et opslag" er rykket frem fra fase 2 til fase 1.** Ellers kunne den rigtige database ikke afprøves af brugeren.
- **B-19 Kun det byggede vises.** Scan nu, runden, genveje, forbrug, integrationer, statistik og redigering af søgeprofiler dukker op i de faser, hvor de bliver bygget.
- **B-20 Publiceret, irrelevant og arkiveret ligger i Arkiv** og ikke i det daglige feed. Søgning finder dem stadig.
- **B-22 "Spring over" lægger kilden til i morgen.** Den tæller ikke som set, og forsinkelsen regnes fortsat fra sidste gang, kilden blev set.
- **B-23 Egne opslag tæller ikke som "nye fund".** Tallet er forbeholdt det, appen selv finder. Indtil fase 3 vil det derfor være 0.
- **B-24 Navneformer og flertydige navne** på personer vises først i fase 3, hvor navnene bruges som søgeord.
- **B-25 Søgeadresserne til platformene kan rettes i appen.** De er ikke officielt dokumenteret og kan ændre sig.
- **B-26 www beholdes på ukendte websider,** fordi nogle sider ikke virker uden.
- **B-21 Noter er ikke krypteret i databasen.** Det står i appen under Indstillinger.

- **B-27 Bluesky bruges med en app-adgangskode.** Appen logger ind på en gratis konto og sender aldrig andet end koder i formatet xxxx-xxxx-xxxx-xxxx. Kontoen bør kun bruges til Kilderadar. Koden ligger som Secret. De midlertidige sessionsnøgler ligger i databasen, så der ikke logges ind på ny hvert minut.
- **B-28 Steder og emner er to slags profiler.** En emneprofil, fx Skoler og børn, giver kun fund, når opslaget også nævner et sted fra de stedprofiler, den er knyttet til. Derfor koster emneprofiler ingen ekstra søgninger.
- **B-29 Navne på personer søges sammen med stederne.**
- **B-30 Højst 25 opslag pr. søgning og 30 vurderinger pr. kørsel.** Resten tages i næste minut. Det holder CPU-tiden nede. Se også B-39.
- **B-31 Et opslag regnes først som slettet, når det mangler to gange i træk.** Derefter tømmes teksten, og noterne bliver.
- **B-32 Loggen viser kun scanninger med nye fund eller fejl.** Ellers ville den få 1.440 linjer om dagen.
- **B-33 Oprydning:** Irrelevante fund slettes efter 30 dage og øvrige efter 90 dage. Begge tal kan ændres. Fund med bogmærke, note, emneord eller opfølgningsdato og brugerens egne opslag ryddes aldrig op.
- **B-34 Fund i arkivet og egne opslag kan slettes for altid,** enkeltvis eller flere ad gangen. Noterne slettes med. Appen husker kun opslagets ID i 180 dage, så scanningen ikke finder det igen. Ønsket af brugeren.
- **B-35 "Høj aktivitet" kræver mindst 30 fund på 30 dage** at sammenligne med. Før det vises mærket ikke på rigtige fund.
- **B-36 Mindste aktivitet pr. søgeprofil er udeladt.** Et opslag uden reaktioner kan være den bedste historie. Aktivitet indgår i scoren.
- **B-37 Udgår.** Se B-50.
- **B-38 Der søges kun, når brugeren trykker Scan nu.** Ønsket af brugeren 26. december 2026. Erstatter først hvert 15. minut og siden hver dag kl. 6. Under Integrationer kan der stadig vælges hver dag kl. 6 eller hver time. Valget gælder alle søgeprofiler. Lukkes browseren under en scanning, gør serveren den færdig.
- **B-39 Søgninger bladrer tilbage.** Ved én daglig søgning kan et ord have flere end 25 nye opslag. Appen henter derfor videre, til hele perioden er dækket, dog højst omkring 500 opslag pr. ord pr. runde. Fulgte profiler hentes med de 20 nyeste opslag uden at bladre.
- **B-40 Kendte fund opdateres sammen med søgningen.** Reaktioner og slettede opslag kontrolleres under Scan nu, højst én gang i timen pr. fund. Et opslag, der slettes på Bluesky, tømmes derfor først ved en senere scanning. Søges der automatisk, sker det løbende.
- **B-41 Fase 4 er bygget uden at vente på 14 dages måling.** Ønsket af brugeren 26. december 2026. Målingen ligger nu i appen under Statistik.
- **B-42 Et forslag kræver samme sted og samme emne** fra mindst 3 uafhængige afsendere inden for 72 timer. Begge grænser kan ændres. Emner er ord fra emneprofiler og signalord. Ord, der også er institutioner, fx "kommune" og "politi", tæller ikke, fordi de går igen i alt lokalstof.
- **B-43 Uafhængige afsendere tælles forsigtigt.** Samme afsender, samme navn på to platforme, næsten ens tekst og samme link uden egne ord tæller som én. Ukendte afsendere i samme gruppe tæller som én. Reglen kan ikke se, om to personer kender hinanden, og det står i appen.
- **B-44 Et afvist forslag vender først tilbage,** når der er kommet lige så mange nye uafhængige afsendere til, som grænsen kræver. Nye opslag om en samlet sag giver et forslag om at føje dem til sagen.
- **B-45 Usædvanlig stigning** er mindst 5 afsendere på et døgn og mindst 3 gange det normale. Døgnet regnes tilbage fra seneste scanning. Vises først efter 14 dage. Emner, der vender tilbage efter mindst 4 uger, vises også.
- **B-46 Mønstre findes efter scanningen** i et særskilt trin. Databasen finder kandidaterne, og Workeren læser højst 80 opslag.
- **B-47 Et fund er "brugt",** når det har bogmærke, ligger i en sag eller har en status som Interessant, Til opfølgning, Under research, Artikelidé eller Publiceret. Statistikken går højst 30 dage tilbage, fordi irrelevante fund slettes derefter.
- **B-48 Slettes en sag, bliver opslagene.** Sagens egne noter og kontakter slettes. Fund i en sag eller med en kontakt ryddes aldrig op automatisk.
- **B-49 Der søges fra sidste scanning og frem,** dog højst 30 dage tilbage. Første gang er det 3 dage. Ellers ville opslag gå tabt, når der går lang tid mellem to scanninger.
- **B-50 Ingen notifikationer.** Godkendt af brugeren 26. december 2026. Når brugeren selv starter søgningen, er der ikke noget at give besked om.
- **B-51 Eksport indeholder kun brugerens eget arbejde.** Det er noter, status, datoer, emneord, sager og kontakter samt platform og link. Tekst og afsender er kun med på opslag, som brugeren selv har skrevet ind. Vilkårene for videre brug af indhold fra Bluesky er ikke læst til bunds, så det er udeladt.
- **B-52 Excel-filen dannes i browseren uden et ekstra bibliotek.** Celler er altid tekst, tal eller datoer og aldrig formler. I CSV får celler, der ligner en formel, en apostrof foran.
- **B-53 Sikkerhedskopien bruger navne og links i stedet for interne numre,** så den kan lægges ind i en tom database. Den har kun fund, der er arbejdet med. Bluesky-tekst er ikke med og hentes igen ved næste Scan nu.
- **B-54 Gendannelse er én samlet transaktion.** Fejler noget, er intet ændret. "Flet" sletter aldrig, og den nyeste udgave vinder. "Erstat alt" henter først en kopi af det nuværende.
- **B-55 Service workeren gemmer kun appens egne filer.** Fund og noter gemmes aldrig på enheden. Uden net vises en besked, og appen prøver selv igen.

## Konflikter i kravene, og hvordan de er løst

| Krav | Problem | Løsning |
|---|---|---|
| "Ulæst" som status og "Gemt" som kort (§5, §14) | Bogmærke og status blandes | Bogmærke er sit eget felt |
| Alle otte handlinger på hvert kort (§6) | Kortene bliver tunge | Fire vises. Resten ligger i menuen og sidepanelet |
| Søgeinterval pr. profil (§10) | Ens ord søges kun én gang | Ét fælles tidspunkt for alle profiler, se B-38 |
| Omtale på flere platforme (§12, §13) | Kun én automatisk platform | Bluesky sammenholdes med egne, manuelt tilføjede fund |
| Højrekolonnen (§8) på mobil | Skubber feedet ned | Kun runden vises. Resten ligger under Mere |

## Risici

1. **Få fund.** Dansk lokalstof på Bluesky kan være sparsomt. Mål antallet af brugbare fund i de første 14 dage efter fase 3, før fase 4 bygges.
2. **CPU-grænsen.** Er ikke målt på Cloudflare endnu. Kan ses under Metrics på Workeren, når scanningen har kørt et døgn. Reserveplan: færre søgninger pr. minut (`PR_MINUT` i `src/faelles/regler.ts`).
3. **Fælles konto.** Andre Workers på kontoen bruger af samme daglige grænser. Appen kan kun se sit eget forbrug.
4. **Automatisk oprettelse af databasen** virker på brugerens konto. Bekræftet i fase 1.
5. **Sårbarheder i byggeværktøjer.** `npm audit` melder om sharp og undici, som følger med Wrangler. De bruges kun under udvikling og er ikke med i appen.

## Afklaret med brugeren

- Skitserne er godkendt 26. december 2026.
- Der startes med Næstved og Faxe. Flere kommuner kan tilføjes i appen senere.
- Brugeren vil selv kunne tilføje politikere og deres profiler, se B-15.
