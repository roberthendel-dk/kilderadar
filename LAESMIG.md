# Kilderadar

Personligt researchværktøj til lokaljournalistik. **Version 0.5: fase 5 af 6.**

Du kan gemme opslag fra alle platforme, læse, sortere, søge, skrive noter, sætte emneord og opfølgningsdatoer og arkivere. Du har en manuel runde på tværs af platforme og en liste over politikere og andre personer. Appen søger på Bluesky, når du trykker **Scan nu**.

## Den manuelle runde

1. Gå til **Manuelle kilder**, og vælg **Tilføj kilde** eller **Indsæt mange**. Ét link pr. linje, gerne med navn.
2. Tryk **Fortsæt gennemgang** på overblikket. Kilden åbner i en ny fane.
3. Kom tilbage til Kilderadar, og vælg **Gennemgået**, **Gem et opslag herfra** eller **Spring over**. Springer du over, kommer kilden igen i morgen.

Under **Platforme** kan du tilføje en platform, der mangler, og rette en søgeadresse, hvis en platform har ændret den.

Under **Personer** kan du indsætte byrådet på én gang: `Navn; parti; kommune; rolle`, én person pr. linje. Du kan også kopiere fire kolonner fra et regneark.

## Søgning på Bluesky

**Sæt Bluesky op:**

1. Opret en gratis konto på bsky.app, som du kun bruger til Kilderadar.
2. Gå i Bluesky til **Settings**, **Privacy and security** og **App passwords**. Lav en app-adgangskode uden adgang til direkte beskeder.
3. Åbn din Worker i Cloudflare, vælg **Settings**, og find **Variables and Secrets**. Tilføj to af typen **Secret**:
   - `BLUESKY_BRUGER`: kontoens brugernavn, fx `navn.bsky.social`
   - `BLUESKY_APP_ADGANGSKODE`: app-adgangskoden
4. Tryk **Deploy**, åbn **Integrationer** i Kilderadar, og tryk **Test forbindelsen**.

Skriv aldrig koden i en chat, en mail eller her på GitHub. Brug ikke din almindelige adgangskode. Appen afviser den.

**Hvornår:** Appen søger kun, når du trykker **Scan nu**. Den henter alt siden sidst, dog højst 30 dage tilbage, og kan bruges hvert 5. minut. Vil du have den til at søge selv, kan du vælge hver dag kl. 6 eller hver time under **Integrationer**.

**Ret, hvad der bliver fundet:** Klik på en søgeprofil i menuen, og vælg **Ret profil**. **Prøv profilen** viser, hvad ændringen gør ved de fund, du allerede har. Under et fund kan du vælge **Vis færre af den slags**. Under **Relevans** bestemmer du, hvad der trækker et fund op.

**Relevansscoren** viser, hvor godt et fund passer til dine søgeord. Den siger intet om, hvorvidt oplysningerne er rigtige.

## Sager og mulige historier

- **Sager** samler opslag, noter, kontakter og en opfølgningsdato om den samme historie. Vælg **Læg i en sag** under de tre prikker på et fund, eller markér flere fund og vælg **Saml i sag**.
- **Mulige historier** ligger øverst under **Sager**. Appen foreslår en historie, når mindst tre uafhængige afsendere nævner samme sted og emne inden for tre døgn. Grænserne kan ændres samme sted. Appen ved ikke, om oplysningerne er rigtige.
- **Statistik** viser, hvor mange af fundene fra Bluesky du har brugt, og hvilke søgeord der giver noget.

## Eksport og sikkerhedskopi

Begge ligger under **Indstillinger**.

- **Eksport** giver dig noter, sager og kontakter med links til opslagene i Excel, CSV eller JSON. På en sags side kan du hente kun den sag som Excel.
- **Hent sikkerhedskopi** giver én fil med alt dit arbejde. Den er ikke krypteret, så gem den et sikkert sted. Appen minder dig om det efter 30 dage.
- **Læg en kopi ind:** **Flet ind** lægger det til, der mangler. **Erstat alt** sletter det nuværende først, men giver dig en kopi af det inden.

## Læg appen på iPhone

1. Åbn Kilderadar i Safari.
2. Tryk på **Del**, og vælg **Føj til hjemmeskærm**.
3. Åbn appen fra hjemmeskærmen, og log ind én gang til. Appen deler ikke login med Safari.

På Mac og pc kan du i Chrome trykke **Installer** under **Indstillinger**.

## Slet et fund

Åbn **Arkiv**, vælg **…** på fundet og **Slet for altid**. Skal flere væk, så markér dem først. Noterne slettes med, og det kan ikke fortrydes. Dine egne opslag kan også slettes uden for arkivet.

## Sæt appen op uden terminal

Du skal bruge en gratis konto hos Cloudflare. Vælg aldrig en betalt plan. Appen kan køre på gratisplanen.

### 1. Hent appen ind i Cloudflare

1. Åbn **Workers & Pages** på dash.cloudflare.com, og vælg **Create application**.
2. Vælg **GitHub**, giv adgang til repoet `kilderadar`, og vælg det.
3. Kontrollér felterne:
   - Navn: `kilderadar` (skal være præcis det samme som i `wrangler.jsonc`)
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
4. Tryk **Save and Deploy**, og vent, til den er færdig. Databasen oprettes automatisk.

Fejler det med en besked om databasen: Opret en D1-database med navnet `kilderadar` i Cloudflare, kopiér dens ID, og tilføj `"database_id": "…"` ved siden af `"database_name"` i `wrangler.jsonc` på GitHub.

### 2. Lav din adgangsnøgle

1. Åbn din nye adresse, som ender på `workers.dev`, og tilføj `/noegle.html`.
2. Gem **nøglen** i din adgangskodeadministrator.
3. Kopiér **hash**.
4. Gå i Cloudflare til din Worker, vælg **Settings**, og find **Variables and Secrets**. Vælg **Add**.
5. Type: **Secret**. Navn: `ADGANGSNOEGLE_HASH`. Værdi: din hash. Tryk **Deploy**.
6. Genindlæs appen, og log ind med nøglen.

Mister du nøglen, laver du en ny på samme måde. Dine data bliver liggende.

## Godt at vide

- **Appen henter kun opslag fra Bluesky.** Når du gemmer et link fra en anden platform, skriver du selv det, du vil huske.
- **Gamle fund ryddes op** efter 30 dage, hvis de er irrelevante, og ellers efter 90. Alt med bogmærke, note, emneord eller opfølgningsdato bliver liggende. Tallene kan ændres under Integrationer.
- **Demoen** ligger kun i din browser og blandes aldrig med dine egne fund.
- **Nye fund** tæller det, appen selv har fundet siden dit forrige besøg. Dine egne opslag tæller ikke med. Et besøg slutter efter 30 minutter uden aktivitet.
- **Fortrolige kilder** hører ikke hjemme her. Noterne er ikke krypteret i databasen.
- **Glemte du at tage en kopi,** gemmer Cloudflare D1 tidligere versioner af databasen i 7 dage på gratisplanen.

Tryk `?` i appen for at se tastaturgenvejene.

## Til udvikleren

```
npm install
cp .dev.vars.example .dev.vars   # indsæt hash af en lokal nøgle
npm run dev                      # http://localhost:8787
npm test
```

Dokumentation: `docs/00-beslutninger.md` er stedet at starte.
