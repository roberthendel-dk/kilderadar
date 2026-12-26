# Kilderadar

Personligt researchværktøj til lokaljournalistik. **Version 0.2: fase 2 af 6.**

Du kan gemme opslag fra alle platforme, læse, sortere, søge, skrive noter, sætte emneord og opfølgningsdatoer og arkivere. Du har en manuel runde på tværs af platforme og en liste over politikere og andre personer. Den automatiske scanning af Bluesky kommer i fase 3.

## Den manuelle runde

1. Gå til **Manuelle kilder**, og vælg **Tilføj kilde** eller **Indsæt mange**. Ét link pr. linje, gerne med navn.
2. Tryk **Fortsæt gennemgang** på overblikket. Kilden åbner i en ny fane.
3. Kom tilbage til Kilderadar, og vælg **Gennemgået**, **Gem et opslag herfra** eller **Spring over**. Springer du over, kommer kilden igen i morgen.

Under **Platforme** kan du tilføje en platform, der mangler, og rette en søgeadresse, hvis en platform har ændret den.

Under **Personer** kan du indsætte byrådet på én gang: `Navn; parti; kommune; rolle`, én person pr. linje. Du kan også kopiere fire kolonner fra et regneark.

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

- **Appen henter ikke opslag.** Når du gemmer et link, skriver du selv det, du vil huske.
- **Demoen** ligger kun i din browser og blandes aldrig med dine egne fund.
- **Nye fund** tæller det, appen selv har fundet siden dit forrige besøg. Dine egne opslag tæller ikke med. Et besøg slutter efter 30 minutter uden aktivitet.
- **Fortrolige kilder** hører ikke hjemme her. Noterne er ikke krypteret i databasen.
- **Backup** kommer i fase 5. Indtil da gemmer Cloudflare D1 tidligere versioner af databasen i 7 dage på gratisplanen.

Tryk `?` i appen for at se tastaturgenvejene.

## Til udvikleren

```
npm install
cp .dev.vars.example .dev.vars   # indsæt hash af en lokal nøgle
npm run dev                      # http://localhost:8787
npm test
```

Dokumentation: `docs/00-beslutninger.md` er stedet at starte.
