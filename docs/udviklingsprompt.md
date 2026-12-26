# Udviklingsprompt – Kilderadar 1.0.0

## 0. Sådan skal du arbejde

Du er senior fullstack-udvikler med erfaring i React, TypeScript, Cloudflare Workers, D1, API-integrationer, sikkerhed og redaktionelle værktøjer til journalister.

Du skal bygge **Kilderadar**: et personligt researchværktøj, der finder mulige lokale nyhedshistorier på sociale medier og samler journalistens manuelle runde på tværs af platforme ét sted. Brugeren er én dansk lokaljournalist, der blandt andet dækker Næstved og Faxe kommuner.

Kilderadar skal hver morgen besvare to spørgsmål på under et minut: **Hvad er nyt i mit område?** Og: **Hvilke kilder mangler jeg at gennemgå?**

Det er et rigtigt arbejdsredskab, ikke en prototype. Alle knapper, filtre og tal skal virke mod rigtige data. Du må ikke bruge pseudokode, "kommer snart", hardkodede tal eller opdigtede scannings- og testresultater. Funktioner, der ikke er bygget endnu, vises ikke i brugerfladen.

### Kilder

1. `docs/00-beslutninger.md`: beslutningsloggen, som du opretter i fase 0. Den går forud for alt andet.
2. Denne prompt (afsnit 0–13).
3. **Bilag A: Kravspecifikation**, nederst i dokumentet. Den gælder, hvor 1 og 2 ikke siger andet. Læg den i repoet som `docs/kravspecifikation.md`. Henvisninger med § gælder bilaget.

### Prioritering ved konflikter

1. 0 kr. i drift, uden betalingskort og uden risiko for merbetaling.
2. Platformenes vilkår overholdes. Ingen scraping og ingen omgåelse af login eller kvoter.
3. Ærlighed: Ægte og simulerede data blandes aldrig, status viser den faktiske tilstand, og alle links går til den konkrete kilde.
4. Journalistens egne noter, statusser og kildelister må aldrig gå tabt.
5. Hastighed og enkelhed i den daglige brug.
6. Visuelt design. Det skal være gennemarbejdet, men aldrig på bekostning af 1–5.

**Grundregel:** Kan et krav ikke løses forsvarligt inden for gratisgrænserne eller vilkårene, så byg den del, der kan lade sig gøre, dokumentér begrænsningen og vis den ærligt i brugerfladen.

### Arbejdsrækkefølge med stop

**Stop efter hver fase** med en kort statusrapport: hvad virker, hvad mangler, kendte begrænsninger og hvilke tests der er grønne. Vent på godkendelse, før du går videre.

- **Fase 0 – Analyse og beslutninger:** Kontrollér API-vilkår og gratisgrænser mod de officielle kilder (afsnit 2). Skriv `docs/00-beslutninger.md`, `docs/01-datamodel.md`, `docs/02-arkitektur.md` med kvotebudget og `docs/03-testplan.md`. Lav statiske HTML-mockups i `mockups/` af seks nøgleskærme: overblik på desktop (lys og mørk), sidepanel med et fund, manuelle kilder, redigering af søgeprofil, integrationer samt feed på mobil.
- **Fase 1 – Fundament og feed:** projektskelet, designtokens, app-skal, login, database og migreringer, demotilstand, feed med filtre og handlinger, sidepanel, noter, statusser og global søgning.
- **Fase 2 – Manuelle kilder:** kildeoversigt, personliste med profiler, morgenrunde, søgegenveje og manuel oprettelse af fund. *Herefter er appen nyttig i sig selv, også uden automatiske integrationer.*
- **Fase 3 – Bluesky:** søgeprofiler, scanningskø, planlagte scanninger, dubletkontrol, relevansscore, kvotestyring og scanningslog.
- **Fase 4 – Mønstre og sager:** forslag til historier, samling af fund i sager, kontaktpersoner, populære emner og statistik.
- **Fase 5 – Notifikationer, eksport og PWA:** browsernotifikationer, stilleperioder, daglig oversigt, eksport, sikkerhedskopi og gendannelse samt installation på iPhone.
- **Fase 6 – Test og levering:** fuld testkørsel, mobil- og tilgængelighedstest, dokumentation og ZIP-fil.

---

## 1. Afgrænsning af version 1.0

Disse beslutninger går forud for bilaget:

- **Én bruger.** Ingen brugerstyring og ingen roller.
- **Bluesky er den eneste automatiske kilde.** YouTube og Reddit indgår kun som manuelle genveje og manuelle kilder (se afsnit 2). Byg ingen integrationer til dem, og lav ikke felter til subreddits og YouTube-kanaler i søgeprofilerne. Kanaler og subreddits kan registreres under Manuelle kilder.
- **Feedets filtre** er: Alle, Ulæste, Bluesky, Tilføjet manuelt, Høj aktivitet og Høj relevans.
- **Facebook, Instagram, TikTok, LinkedIn og X er kun manuelle.** Den manuelle runde dækker dem alle samt YouTube, Reddit, Bluesky og almindelige websider (afsnit 9). Appen åbner links og husker, hvad der er gennemgået. Den henter aldrig indhold fra dem, heller ikke via forhåndsvisning af links.
- **Mastodon og Threads** indgår ikke fra start, men brugeren kan selv tilføje dem som egne platforme i den manuelle runde.
- **Integrationer er moduler** med et fælles interface (`søg`, `opdatér`, `kontrollérSlettet`, `kvote`, `status`), så en ny kilde senere kan tilføjes uden ændringer i feedet.
- **"Historier" er forslag.** Appen peger på mulige mønstre, men brugeren bekræfter, før fund samles i en sag.

---

## 2. Platforme: forudsætninger, som skal kontrolleres i fase 0

Oplysningerne er undersøgt i december 2026. Kontrollér dem mod de officielle sider, notér dato og kilde i beslutningsloggen, og sig til, hvis noget afviger.

### Reddit: udgår som automatisk kilde

Ifølge samstemmende omtaler af Reddits egne meddelelser stoppede nye ansøgninger om offentlig API-adgang 31. oktober 2026, RSS-feeds blev lukket 13. november 2026, og den resterende offentlige API-adgang lukker i marts 2027. Byg derfor ikke integrationen, og vis den ikke som "afventer godkendelse".

### Bluesky

- Brug den officielle API. Søgning i opslag (`app.bsky.feed.searchPosts`) kræver efter alt at dømme login med en gratis **app-adgangskode**. Anbefal i vejledningen en separat Bluesky-konto til formålet. Adgangskoden ligger kun som hemmelighed på serveren.
- Genbrug sessionen, og forny den med refresh-token. Log ikke ind ved hver scanning.
- Regn ikke med, at `OR` virker i søgningen. Søg på ét ord eller én frase ad gangen, slå ens søgeord fra flere profiler sammen, og udfør AND, OR, NOT og eksklusioner i egen kode.
- Direkte links bygges af profil og opslags-ID (`https://bsky.app/profile/{did}/post/{rkey}`). Svar linker til det konkrete svar og til tråden.
- Opdatér reaktioner på nyere fund i samlede kald. Findes et opslag ikke længere, fjernes tekst og billede, og fundet markeres "Slettet hos kilden". Brugerens egne noter bevares.

### YouTube: udgår som automatisk kilde

Fravalgt af brugeren. Byg ikke integrationen, og kald ikke YouTubes API. YouTube er en manuel kilde og søgegenvej på linje med de øvrige platforme. Bilagets krav om YouTube-integration, YouTube-kvoter og YouTube-filter bortfalder.

---

## 3. Teknisk ramme

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide React og Recharts. Brug kun de shadcn-komponenter, der er behov for.
- **Backend:** én Cloudflare Worker med API, planlagte scanninger og Static Assets. Database: Cloudflare D1.
- **Repo:** `kilderadar` på GitHub. Cloudflare bygger og udgiver automatisk ved push til `main`, inklusive databasemigreringer. **Brugeren skal kunne sætte alt op i browseren uden terminal.**
- **Adresse:** den gratis `workers.dev`-adresse. Intet eget domæne.
- **Skrifttype:** Inter eller Plus Jakarta Sans med åben licens, lagt lokalt i projektet. Ingen CDN'er, ingen analytics og ingen tredjepartskald fra browseren ud over miniaturebilleder fra platformene.
- **Tid:** gem i UTC, vis i `Europe/Copenhagen` med danske formater. Test skift til sommer- og vintertid.
- **Hemmeligheder** ligger kun som Worker secrets. Lever `.dev.vars.example` uden værdier.

### Gratisgrænser, som arkitekturen skal holde sig inden for

| Ressource | Cloudflares gratisplan (kontrollér i fase 0) |
|---|---|
| Forespørgsler | 100.000 pr. dag |
| CPU-tid | 10 ms pr. kald, også ved planlagte kørsler |
| Udgående kald | 50 pr. kørsel |
| Cron Triggers | 5 pr. konto |
| D1 læste rækker | 5 mio. pr. dag |
| D1 skrevne rækker | 100.000 pr. dag |
| D1 størrelse | 500 MB pr. database |

Kontoen bruges også til brugerens andre Workers, og flere af grænserne deles. Derfor gælder:

- **Brug kun én Cron Trigger.** Den kører hyppigt, tager få opgaver fra en kø i databasen og stopper. Udgangspunktet er ét kald i minuttet med højst 3–4 eksterne kald. Mål CPU-tiden, og justér.
- Al scanning skal kunne genoptages. En afbrudt kørsel må hverken tabe eller fordoble fund.
- Skriv kun til databasen, når noget er ændret. Brug indekser og sidevisning, og undgå fulde tabelgennemløb.
- Tunge beregninger, fx Excel-eksport, sker i browseren.
- **Opgradér aldrig til en betalt plan,** og vejled aldrig brugeren i det. Rammes en grænse, sættes scanningen på pause.
- Kvoteforbrug tælles i egen database. Ved 80 % vises en advarsel, og ved 95 % sættes integrationen på pause til næste nulstilling. Tallene mærkes som appens egen optælling.

---

## 4. Login og sikkerhed

- **Adgangsnøgle:** En lang, tilfældig nøgle på mindst 128 bit gemmes som SHA-256-hash i en Worker secret. Brug ikke selvvalgte adgangskoder, for sikker hashing af dem passer dårligt til 10 ms CPU-tid. Lever en lokal hjælpeside, der danner nøgle og hash i browseren uden at sende dem nogen steder.
- Session i en `HttpOnly`-, `Secure`- og `SameSite=Lax`-cookie med 30 dages varighed. "Log ud overalt" findes under Indstillinger.
- Begræns loginforsøg, og beskyt alle ændringer mod CSRF. Alt undtagen loginsiden, privatlivssiden og statiske filer kræver login.
- Afhæng ikke af tjenester, der kræver betalingskort ved oprettelse.
- Tekst fra platformene er upålidelig og vises altid som ren tekst, aldrig som HTML. Tillad kun `https`-links til eksterne kilder.
- Content-Security-Policy, `noindex` og `Referrer-Policy: no-referrer`, så platformene ikke kan se, at journalisten kommer fra Kilderadar.
- Logs indeholder ingen nøgler, noter eller kontaktpersoner.
- Skriv tydeligt, at fortrolige kilder ikke skal registreres i appen.

---

## 5. Datamodel

Dokumentér skemaet i `docs/01-datamodel.md`. Mindst: `fund`, `fund_match` (fund, profil og det ord, der matchede), `aktivitet` (målinger over tid), `soegeprofiler`, `noegleord`, `overvaagede_konti`, `platforme`, `kildetyper`, `manuelle_kilder`, `gennemgange`, `sager`, `sag_fund`, `noter`, `kontaktpersoner`, `tags`, `scoreregler`, `scanningskoe`, `scanningslog`, `kvoteforbrug`, `push_abonnementer`, `indstillinger` og `skemaversion`.

- **Hentet indhold og journalistens arbejde holdes adskilt,** så platformdata kan slettes eller opdateres, uden at noter, tags og status forsvinder.
- Hvert fund er unikt på platform + platformens eget ID. Rammer det flere profiler, er der stadig kun ét fund med flere etiketter.
- **Statusser** følger §14. "Gemt" er et selvstændigt bogmærke, ikke en status. "Ny" betyder registreret siden sidste besøg, og "ulæst" betyder ikke åbnet eller markeret som læst.
- **Oprydning:** Irrelevante fund slettes efter 30 dage, og ulæste og læste fund uden bogmærke, note, tag eller sag slettes efter 90 dage. Begge frister kan ændres. Slettede fund huskes kun som ID, så de ikke dukker op igen.

---

## 6. Søgeprofiler og match

Danske søgeord giver mange falske match. Det er her, appen bliver enten nyttig eller støjende.

- **Ordgrænser som standard:** Eksklusionen "køb" må ikke ramme "København" eller "købstad". Hvert ord kan indstilles til *helt ord*, *starter med* (`lukning*` rammer "lukningstruet") eller *eksakt frase*.
- **Bøjninger** af signalord angives som stammer, fx `fyr*` med undtagelser for "fyrværkeri" og "fyrtårn". Vis brugeren, hvad en regel rammer.
- Behandl æ/ae, ø/oe og å/aa ens, og ignorér store og små bogstaver.
- **Flertydige stednavne:** "Faxe" kan være sodavand, "Hyllinge" findes også i Sverige, og "Næstved" giver mange sportsresultater. Et ord kan markeres som *flertydigt*. Så kræver det et støtteord, fx "kommune", "byråd", "borgmester" eller et andet lokalt stednavn. Lever fornuftige standarder.
- **Logik:** en enkel formular med "Mindst ét af", "Skal også indeholde" og "Må ikke indeholde". Den dækker OR, AND og NOT uden søgesyntaks.
- **Testknap:** "Prøv profilen" kører mod de indsamlede fund og viser, hvad der ville være kommet med, og hvad der ville være sorteret fra, uden at bruge kvote.
- **Lær af fravalg:** Når et fund markeres som irrelevant, kan brugeren med ét klik ekskludere et ord eller en afsender fra profilen.
- **Personer:** Brugeren kan selv tilføje, rette og slette politikere og andre med en offentlig rolle: navn, andre navneformer, rolle, parti, kommune og profiler på alle platforme. Navnet indgår i match og score. Bluesky-profiler kan følges automatisk, og øvrige profiler kan lægges på den manuelle runde. Personer kan også indsættes som en liste.
- Lever de seks profiler fra §4 med gennemtænkte startord. Listen over personer er tom fra start. Opfind aldrig navne.

---

## 7. Relevansscore

- En regelbaseret score fra 0 til 100, der beregnes ved registrering og igen, når reaktionstallene ændrer sig.
- Udgangspunkt for vægtning: sted 30, signalord 25, personer og institutioner 15, aktivitet 15, flere søgeord 10 og alder 5. Vægtene kan ændres og nulstilles.
- For manuelt tilføjede fund udgår aktivitet, og resten omregnes til 100. Har brugeren ikke indsat tekst, vises ingen score.
- **Forklaringen** vises i klart sprog, fx: "Sted: *Fensmark* (+30) · Signalord: *lukning* (+25) · Opslaget er under 6 timer gammelt (+5)".
- "Høj relevans" er som standard 60 og derover. "Høj aktivitet" betyder markant flere svar end normalt for de indsamlede Bluesky-fund. Dokumentér reglen, og vis intet mærke, når der er for lidt data.
- Ved scoren står altid: *"Viser, hvor godt fundet passer til dine søgeord. Siger intet om, hvorvidt oplysningerne er rigtige."*

---

## 8. Mulige historier

- Foreslå en historie, når mindst tre forskellige afsendere inden for 72 timer nævner samme sted og samme signalord eller emne. Grænserne kan justeres.
- Genopslag, citater uden egen tekst og næsten enslydende tekster tæller som **én** kilde. Vis fx "5 opslag, 3 uafhængige afsendere".
- Vis altid begrundelsen og alle originale links. Brugeren vælger **Saml i sag**, **Afvis** eller **Tilføj til eksisterende sag**.
- "Usædvanlig stigning" vises først, når der er mindst 14 dages data at sammenligne med. Indtil da står der, at appen stadig samler data.
- Beregningen sker trinvist og begrænset til nyere fund, så CPU-grænsen holdes.

---

## 9. Manuelle kilder og morgenrunde

Den manuelle runde er appens vigtigste funktion ved siden af feedet og skal være lige så gennemarbejdet. **Den dækker alle platforme på lige fod og er ikke et Facebook-modul.** Det går forud for §11, hvor felter og funktioner gælder for alle platforme.

- **Platforme og kildetyper:**

| Platform | Kildetyper |
|---|---|
| Facebook | Gruppe, side, profil, begivenheder, søgning |
| Instagram | Profil, hashtag, sted, søgning |
| TikTok | Profil, hashtag, søgning |
| LinkedIn | Virksomhedsside, profil, gruppe, søgning |
| X | Profil, liste, hashtag, søgning |
| YouTube | Kanal, playliste, søgning |
| Reddit | Subreddit, søgning |
| Bluesky | Profil, feed, liste, søgning |
| Anden webside | Forum, debatside, hjemmeside, andet |

- **Genkendelse:** Når brugeren indsætter et link, foreslår appen platform og kildetype ud fra adressen alene. Den henter ikke siden. Forslaget kan altid rettes, og ukendte adresser bliver "Anden webside".
- **Egne platforme:** Brugeren kan tilføje en platform med navn, ikon og farve uden ændringer i koden. Platforme og kildetyper ligger som data, ikke som faste valg i koden.
- **Samme funktioner overalt:** hyppighed, prioritet, område, kategori, noter, gennemgang og "Gem et opslag" virker ens for alle platforme. Felter, der ikke giver mening for kildetypen, skjules.
- **Overblik:** Kilderne kan filtreres og grupperes efter platform, område, kategori og status, og hver kilde viser platformens logo og navn.
- **Rækkefølge i runden:** Brugeren vælger mellem *prioritet*, *platform for platform* eller *område for område*. Runden kan også begrænses til én platform, og fremdriften vises både samlet og pr. platform.

- **Morgenrunden** er de kilder, der skal gennemgås i dag ud fra hyppighed og prioritet. **Fortsæt gennemgang** åbner næste kilde i en ny fane. Når brugeren vender tilbage, vises tre valg: **Gennemgået**, **Gem et opslag herfra** og **Spring over**.
- En kilde markeres aldrig automatisk som gennemgået, bare fordi den er åbnet.
- **Gem et opslag:** Brugeren indsætter linket og eventuelt selv tekst, afsender og tidspunkt. Appen henter intet. Fundet mærkes "Tilføjet manuelt".
- Hurtig oprettelse af mange kilder: Indsæt en liste med navn og link pr. linje, gerne fra flere platforme på én gang, kontrollér, og gem.
- **Søgegenveje** findes for alle platforme, der har en søgeadresse, og åbner platformens egen søgning på det valgte søgeord. En søgning kan gemmes som en kilde på runden. Genvejene hedder altid "Søg på Instagram", "Søg på Facebook" osv. og præsenteres aldrig som fund. Skabelonerne kan redigeres, for platformene ændrer adresser.
- Forsinkede kilder fremhæves med tekst, fx "3 dage forsinket".

---

## 10. Design

Følg §2–§8 og §17. Derudover:

- **Kontrast er kontrolleret:** Gråblå `#707186` har kun 4,43:1 på baggrunden `#F6F6FA` og under 4:1 på de limegrønne, lilla og ferskenfarvede kort. Det opfylder ikke WCAG AA til almindelig tekst. Brug en mørkere nuance på `#F6F6FA`, og brug `#191A2C` på farvede kort. Hvid på `#7353E8` er i orden (5,08:1).
- Limegrøn, grøn og orange bruges aldrig som tekstfarve på lys baggrund. Status vises altid med tekst eller ikon ud over farven.
- Mørk tilstand får egne farvetokens og er ikke bare en invertering. Den følger systemet, men kan vælges manuelt.
- **Feedet er hovedsagen.** Vis højst fire handlinger direkte på hvert kort: åbn original, gem, til opfølgning og irrelevant. Resten ligger under de tre prikker og i sidepanelet, så kortene ikke bliver tunge. Alle handlinger fra §6 skal stadig findes.
- Gode tomme tilstande: Fortæl, hvorfor der er tomt, og hvad brugeren kan gøre.
- **Fortryd** i 6 sekunder efter "irrelevant", arkivering og massehandlinger.
- **Tastatur:** `J`/`K` næste og forrige, `O` åbn original, `G` gem, `F` til opfølgning, `X` irrelevant, `/` søg, `Esc` luk, `?` oversigt. Genvejene er slået fra, når der skrives i et felt.
- Brug platformenes logoer efter deres retningslinjer. Lucide har ikke nødvendigvis mærkeikoner, så læg nødvendige SVG'er lokalt.
- Hilsenen bruger navnet fra Indstillinger (standard: Robert) og følger dansk tid.
- Driftskortet viser 0,00 kr. med teksten "Kører på gratisplaner".
- Nederst i menuen, diskret: *Udviklet af RH · version 1.0*.

---

## 11. Demo, notifikationer, eksport og backup

- **Demotilstand** kører på et særskilt datalag i browseren og skriver aldrig i den rigtige database. Et fast banner viser "Demotilstand – alle fund er opdigtede". Brug fiktive personer og brugernavne, og lad demolinks åbne en forklaring i stedet for et opdigtet opslag. **Afslut og slet demodata** fjerner alt med ét klik.
- **Notifikationer** er slået fra som standard. Brug gratis Web Push uden ekstern tjeneste. På iPhone kræver det, at appen er føjet til hjemmeskærmen. Forklar det, og vis først knappen, når enheden understøtter det. Stilleperioder gælder dansk tid, og fund fra perioden samles i én besked bagefter.
- **Eksport:** CSV (UTF-8 med BOM og semikolon), JSON og Excel, dannet i browseren. Beskyt mod formelinjektion. Eksportér som standard egne noter, tags, status, dato, platform og link. Indhold fra platformene medtages kun, hvor vilkårene tillader det.
- **Backup:** Én JSON-fil med søgeprofiler, manuelle kilder, noter, sager, kontaktpersoner og indstillinger, men aldrig API-nøgler. Gendannelse viser en forhåndsvisning og lader brugeren vælge mellem *flet* og *erstat*. Vis en påmindelse, når seneste backup er over 30 dage gammel.

---

## 12. Test

- **Automatiske tests** af genkendelse af links fra alle platforme i afsnit 9, rækkefølge og fremdrift i runden, match (ordgrænser, æøå, flertydige stednavne, eksklusioner), score og forklaring, dubletkontrol, uafhængige afsendere, kvoteberegning og pauser, køens genoptagelse, oprydning, sommertid, login, eksport og gendannelse.
- **Integrationer** testes mod gemte svar: normale svar, tomme svar, 401, 429, 5xx, timeout og ændret format. Genforsøg med stigende ventetid, og respektér `Retry-After`.
- **Belastning:** 10.000 fund, 50 søgeord og 100 manuelle kilder. Mål CPU-tid og databaseforbrug, og sammenlign med grænserne i afsnit 3.
- **Brugerflade:** skærmbilleder i 1440, 1024 og 390 px i lys og mørk tilstand. Gennemgå dem kritisk, og ret, før fasen afleveres.
- Tests, der kræver rigtige konti, Cloudflare eller en iPhone, markeres som **manuelle** med præcis fremgangsmåde.
- Dokumentér hver test som bestået, ikke bestået eller ikke gennemført, med årsag. **Påstå aldrig, at noget er testet, hvis det ikke er.**

---

## 13. Leverancer

1. Komplet kildekode i repoet og `kilderadar-1.0.0.zip` uden `node_modules`, hemmeligheder og testdata.
2. `LAESMIG.md` på dansk: opsætning trin for trin i browseren (GitHub, Cloudflare, D1, hemmeligheder og Bluesky-app-adgangskode), brugervejledning, installation på iPhone, backup, fejlfinding, kendte begrænsninger og versionshistorik.
3. `docs/`: beslutninger, datamodel, arkitektur med kvotebudget, platformvilkår med kontroldato, privatliv, testplan og testrapport.
4. `.dev.vars.example` og migreringsfiler.

Appen skal kunne bruges uden Bluesky-login. Mangler det, viser integrationen "Ikke sat op" med et link til vejledningen, og resten virker.

Version: **1.0.0**. Al tekst i brugerfladen og alle fejlbeskeder er på dansk og fortæller, hvad brugeren kan gøre.

**Start med fase 0.**

---

Bilag A ligger i `docs/kravspecifikation.md`.
