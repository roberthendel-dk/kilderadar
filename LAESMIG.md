# Kilderadar

Personligt researchværktøj til lokaljournalistik. **Version 0.1: fase 1 af 6.**

Du kan gemme opslag fra alle platforme, læse, sortere, søge, skrive noter, sætte emneord og opfølgningsdatoer og arkivere. Den manuelle runde kommer i fase 2 og den automatiske scanning af Bluesky i fase 3.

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
- **Nye fund** tæller fra dit forrige besøg. Et besøg slutter efter 30 minutter uden aktivitet.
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
