# Bilag A: Kravspecifikation

*Den oprindelige kravspecifikation. Afsnit 0–13 ovenfor går forud, hvor de siger noget andet, især om Reddit og YouTube, som ikke længere er automatiske kilder.*

## Byg en webapp til journalistisk overvågning af sociale medier

Udvikl en komplet, funktionel webapp med navnet **Kilderadar**. Webappen skal fungere som et personligt journalistisk researchværktøj, der identificerer potentielle nyhedshistorier på sociale medier gennem overvågning af nøgleord, geografiske områder, emner og specifikke fora.

Målgruppen er en dansk lokaljournalist, der blandt andet dækker Næstved og Faxe kommuner.

Webappen skal være et selvstændigt arbejdsredskab, som journalisten kan have åbent hele arbejdsdagen.

### 1. Ufravigelige økonomiske krav

Webappen skal kunne etableres og drives for **0 kroner om måneden**.

- Ingen betalingskort.
- Ingen abonnementer.
- Ingen betalte API'er.
- Ingen tidsbegrænsede prøveperioder.
- Ingen betalte AI-tjenester.
- Ingen risiko for automatisk merbetaling.
- Ingen krav om eget domæne.
- Ingen betalte designelementer eller skrifttyper.

Gratis API-kvoter skal overvåges automatisk. Når en grænse nærmer sig, skal den pågældende integration sættes på pause.

Hvis en tjeneste indfører betaling, skal den kunne deaktiveres uden konsekvenser for resten af applikationen.

### 2. Visuelt design

Designet skal være moderne, ungdommeligt, stilrent og professionelt. Hent inspiration fra Linear, Notion, Spotify og moderne digitale medieplatforme.

Interfacet skal føles som et gennemtænkt digitalt produkt med en selvstændig visuel identitet. Undgå et traditionelt administrationssystem med tunge tabeller og et kommunalt eller bureaukratisk udtryk.

#### Farvepalette

| Element | Farve | HEX |
|---|---|---|
| Venstremenu | Mørk midnatsblå | `#19192E` |
| Baggrund | Lys lavendelgrå | `#F6F6FA` |
| Primær accent | Elektrisk lilla | `#7353E8` |
| Sekundær accent | Limegrøn | `#C6F773` |
| Lys lilla | Lavendel | `#E8E1FF` |
| Lys orange | Fersken | `#FFE5D9` |
| Lys blå | Himmelblå | `#E4F2FF` |
| Primær tekst | Mørk navy | `#191A2C` |
| Sekundær tekst | Gråblå | `#707186` |
| Kort | Hvid | `#FFFFFF` |
| Aktiv forbindelse | Grøn | `#4DC58B` |
| Advarsel | Orange | `#FFB84C` |

Sørg for tilstrækkelig kontrast mellem tekst og baggrund.

#### Typografi

- Brug Inter eller Plus Jakarta Sans.
- Store, markante overskrifter.
- Lette og læsevenlige brødtekster.
- Overskrifter med en smule negativ bogstavafstand.
- Sidetitel på 30-34 pixel.
- Mellemrubrikker på 18-22 pixel.
- Overskrifter på fund på 17-19 pixel.
- Brødtekst på 14-15 pixel.
- Metadata på 12-13 pixel.
- Store, tydelige statistiktal.

#### Designprincipper

- Afrundede kort med en hjørneradius på 16-22 pixel.
- Afrundede knapper med en hjørneradius på 10-14 pixel.
- Diskrete skygger og tynde kanter.
- God afstand mellem elementerne.
- Farvede emneetiketter.
- Moderne stregikoner fra Lucide Icons.
- Genkendelige platformlogoer.
- Diskrete animationer ved klik og bevægelse med musen.
- Bløde overgange på 150-250 millisekunder.
- Både lys og mørk tilstand.
- Undgå overdreven brug af emojis, farveforløb og dekorative elementer.

Design et enkelt logo med et stiliseret radarsymbol og navnet Kilderadar. Ordet Kilde skal være hvidt og radar limegrønt på den mørke baggrund.

### 3. Overordnet layout

På en computerskærm skal webappen bestå af tre kolonner.

| Område | Bredde | Indhold |
|---|---:|---|
| Venstremenu | 230-250 px | Navigation og søgeprofiler |
| Midterkolonne | Fleksibel | Nyhedsfeed og søgeresultater |
| Højrekolonne | 280-320 px | Kildestatus, genveje og statistik |

Venstremenuen skal være fastgjort, mens brugeren scroller. Højrekolonnen skal kunne skjules, så nyhedsfeedet får mere plads.

Udnyt pladsen på store skærme fornuftigt.

### 4. Venstremenu

Venstremenuen skal have mørk midnatsblå baggrund med lyse ikoner og tekst.

Den skal indeholde følgende menupunkter.

**Arbejdsplads**

- Overblik
- Nye fund
- Gemte fund
- Til opfølgning
- Manuelle kilder
- Arkiv

**Søgeprofiler**

- Næstved
- Faxe
- Kommunalpolitik
- 112 og trafik
- Skoler og børn
- Kultur og arrangementer
- Opret søgeprofil

**Administration**

- Integrationer
- Statistik
- Forbrug
- Indstillinger

Hver søgeprofil skal have sin egen farvede prik og en tæller med antallet af ulæste fund.

Det aktive menupunkt skal fremhæves visuelt.

Nederst skal der være en brugerprofil og et lille kort, der viser den månedlige driftsomkostning på 0,00 kr.

### 5. Dashboard

Øverst skal der være et globalt søgefelt med mulighed for at søge på tværs af alle indsamlede fund.

Til højre placeres et notifikationsikon og en knap til at skifte mellem lys og mørk tilstand.

Under søgefeltet skal der være en tidsafhængig velkomsthilsen.

Eksempel:

**Godmorgen, Robert 👋**

Her er de seneste fund fra dit dækningsområde.

Til højre for velkomsthilsenen placeres en lilla knap med teksten **Scan nu**.

Vis tidspunktet for seneste vellykkede scanning.

#### Statistikkort

Under velkomsthilsenen skal der være fire lige store, klikbare statistikkort.

| Kort | Baggrund | Indhold |
|---|---|---|
| Nye fund | Limegrøn | Antal nye fund siden sidste besøg |
| Seneste døgn | Hvid | Antal fund de seneste 24 timer |
| Gemte historier | Lys lilla | Antal gemte fund |
| Til opfølgning | Fersken | Antal historier, der afventer handling |

Kortene skal have store tal, korte beskrivelser, moderne ikoner og eventuelt små aktivitetsgrafer baseret på faktiske data.

Klik på et kort skal åbne de tilhørende fund.

### 6. Nyhedsfeed

Midterkolonnen er webappens vigtigste element.

Nyhedsfeedet skal bestå af individuelle hvide kort med afrundede hjørner. Hvert kort repræsenterer et fund fra en ekstern kilde.

Øverst i feedet skal der være vandrette filterknapper:

- Alle
- Ulæste
- Bluesky
- YouTube
- Reddit
- Høj aktivitet
- Høj relevans

Vis kun platformfiltre for aktiverede integrationer.

#### Hvert fund skal indeholde

- Platformens logo.
- Platformens navn.
- Afsenderens navn og brugernavn.
- Eventuelt forum eller kanal.
- Tidspunkt for offentliggørelse.
- Tidspunkt for registrering.
- Original overskrift, hvis en sådan findes.
- Tekstuddrag på tre til fem linjer.
- Fremhævelse af matchende nøgleord.
- Matchende søgeprofiler som farvede etiketter.
- Antal kommentarer.
- Antal reaktioner eller likes.
- Eventuelle delinger.
- Relevansscore.
- Indikator for særligt høj aktivitet.
- Markering af ulæste fund.
- Eventuelt miniaturebillede, hvis platformen tillader det.

Hvis et opslag ikke har en overskrift, skal dets første tekstlinje kunne fungere som overskrift. Der må ikke opfindes en overskrift, der tilfører nye oplysninger.

#### Handlinger på hvert fund

| Ikon | Funktion |
|---|---|
| Eksternt link | Åbn originalopslaget |
| Link | Kopiér direkte kildelink |
| Bogmærke | Gem fund |
| Flag | Markér til opfølgning |
| Notesbog | Tilføj journalistisk note |
| Flueben | Markér som læst |
| Øje med streg | Markér som irrelevant |
| Tre prikker | Yderligere handlinger |

Alle handlinger skal have forklarende værktøjstip.

Overskriften skal være klikbar og åbne originalopslaget i en ny fane.

#### Direkte kildehenvisninger

Alle fund skal være sporbare til den oprindelige kilde.

Hvor platformen understøtter det, skal følgende være direkte klikbare:

- Originalopslaget.
- Afsenderens profil.
- Kommentarsporet.
- Det konkrete forum eller subreddit.
- Den konkrete kommentar, hvis det er kommentaren, der har udløst fundet.

En generel søgning må aldrig præsenteres som et direkte link til et originalopslag.

### 7. Detaljevisning

Når brugeren klikker på et fund uden for de direkte kildehenvisninger, skal der åbne et sidepanel fra højre.

Panelet skal indeholde:

- Opslagets tilgængelige tekst.
- Afsender og kildeoplysninger.
- Originalt link.
- Publiceringsdato og klokkeslæt.
- Matchende nøgleord.
- Matchende søgeprofiler.
- Udvikling i aktivitet, hvis data er tilgængelige.
- Journalistiske noter.
- Status.
- Mulighed for at angive en opfølgningsdato.
- Mulighed for at tilføje egne emneord.

Brugeren skal kunne lukke panelet uden at miste sin placering i feedet.

### 8. Højrekolonne

Højrekolonnen skal indeholde mindre informationskort.

#### Din morgenrunde

Et mørkt kort med limegrønne detaljer.

Kortet skal vise, hvor mange manuelle kilder journalisten har gennemgået i dag.

Eksempel:

**Din morgenrunde**

8 af 15 kilder gennemgået

En vandret statusbjælke viser fremdriften.

En limegrøn knap med teksten **Fortsæt gennemgang** åbner den næste kilde.

#### Automatiske kilder

Vis hver integration med platformlogo, tidspunkt for seneste scanning og en statusindikator.

- Grøn betyder aktiv.
- Gul betyder afventer adgang eller midlertidigt sat på pause.
- Rød betyder fejl.
- Grå betyder deaktiveret.

Status skal også fremgå som tekst.

#### Hurtige genveje

- Facebook
- Instagram
- TikTok
- LinkedIn
- X

#### Populære emner

Vis de nøgleord og emner, som har genereret flest fund inden for det seneste døgn.

Vis også emner, der oplever en usædvanlig stigning i aktivitet.

#### Dagens forbrug

Vis aktuelle API-kvoter, forbrug og forventet tidspunkt for nulstilling.

### 9. Sociale medier og integrationer

Understøt følgende platforme i første version.

| Platform | Funktion |
|---|---|
| Bluesky | Automatisk overvågning af offentlige opslag |
| YouTube | Automatisk overvågning inden for gratis API-kvoter |
| Reddit | Automatisk overvågning ved godkendt, gratis API-adgang |
| Facebook | Manuel overvågning og gruppeoversigt |
| Instagram | Manuelle søgegenveje |
| TikTok | Manuelle søgegenveje |
| LinkedIn | Manuelle søgegenveje |
| X | Manuelle søgegenveje |

Mastodon skal ikke indgå.

Threads skal udelades fra første version.

Kontrollér de aktuelle officielle API-vilkår og tekniske muligheder, inden integrationerne implementeres.

Der må ikke anvendes metoder, der omgår adgangsbegrænsninger, betalingskrav eller platformenes vilkår.

### 10. Søgeprofiler

Brugeren skal kunne oprette, redigere, kopiere, deaktivere og slette søgeprofiler.

Hver søgeprofil skal understøtte:

- Navn.
- Beskrivelse.
- Valgfri farve.
- Valgfrit ikon.
- Inkluderede nøgleord.
- Ekskluderede nøgleord.
- Eksakte søgefraser.
- AND-, OR- og NOT-kombinationer.
- Specifikke subreddits.
- Specifikke profiler og kanaler.
- Valg af platforme.
- Sprog.
- Søgeinterval.
- Minimumskrav til aktivitet.
- Individuelle notifikationsindstillinger.

Nøgleord skal kunne tilføjes som små redigerbare etiketter ved at trykke Enter.

#### Eksempel på søgeprofil

**Navn:** Næstved Kommune

**Inkluderede nøgleord:**

Næstved, Naestved, Fensmark, Glumsø, Fuglebjerg, Herlufmagle, Karrebæksminde, Hyllinge, Sandved, Rønnebæk, Mogenstrup.

**Ekskluderede nøgleord:**

Boligannonce, salg, køb, udlejning.

**Platforme:**

Alle tilgængelige automatiske integrationer.

**Interval:**

Hvert 15. minut, hvis platformens gratis kvote tillader det.

### 11. Manuel overvågning af Facebook-grupper

Opret et særskilt modul til manuel overvågning af sociale medier med særligt fokus på Facebook-grupper.

Brugeren skal kunne registrere:

- Gruppens navn.
- Direkte URL.
- Geografisk område.
- Kategori.
- Platform.
- Prioritet.
- Antal medlemmer, hvis det registreres manuelt.
- Ønsket gennemgangshyppighed.
- Seneste gennemgang.
- Egne noter.

Grupperne skal kunne kategoriseres som eksempelvis:

- Lokale borgergrupper.
- Landsbyer.
- Politik.
- Forældre og skoler.
- Trafik.
- Kultur.
- Erhverv.
- Foreninger.
- Boligområder.
- Protest- og interessegrupper.

Brugeren skal kunne åbne en gruppe direkte og efterfølgende markere den som gennemgået.

Kilder, der ikke er gennemgået inden for det valgte interval, skal automatisk fremhæves.

Der skal være mulighed for manuelt at indsætte et link til et interessant opslag og gemme det som et fund i det fælles nyhedsfeed.

### 12. Automatisk relevansvurdering

Implementér en lokal, regelbaseret relevansvurdering uden brug af betalte AI-tjenester.

Hvert fund tildeles en score fra 0 til 100.

Scoren kan baseres på:

- Match med geografiske stednavne.
- Match med lokale politikere og offentlige personer.
- Match med virksomheder og institutioner.
- Antal matchende nøgleord.
- Antal kommentarer.
- Hastigheden i nye kommentarer.
- Antal reaktioner.
- Omtale på flere platforme.
- Opslagets alder.

Brugeren skal kunne redigere vægtningen.

Opret en liste over journalistisk interessante signalord, eksempelvis:

- Fyringer
- Besparelser
- Lukning
- Politianmeldelse
- Underskriftsindsamling
- Borgermøde
- Protest
- Skimmelsvamp
- Arbejdsmiljø
- Mistrivsel
- Byggesag
- Aktindsigt
- Forurening
- Konkurs
- Nedrivning
- Demonstration
- Mistillid
- Klage
- Ulykke
- Afspærring

Brugeren skal kunne se en forklaring på, hvorfor et fund har fået sin score.

Relevansscoren må aldrig fremstilles som en vurdering af oplysningernes troværdighed.

### 13. Registrering af mulige nyhedshistorier

Webappen skal kunne identificere mønstre i de indsamlede fund.

Eksempelvis når:

- Flere forskellige brugere omtaler det samme problem.
- Et bestemt stednavn pludselig optræder hyppigere.
- En sag omtales på flere platforme.
- Et opslag får usædvanligt mange kommentarer på kort tid.
- Et emne dukker op igen efter en længere periode uden aktivitet.

Relaterede opslag skal kunne samles under en fælles historie med adgang til samtlige originale kildelinks.

Genopslag og dubletter skal så vidt muligt identificeres, så de ikke fejlagtigt tæller som uafhængige kilder.

### 14. Journalistisk arbejdsgang

Hvert fund skal kunne have følgende status:

- Ulæst
- Læst
- Interessant
- Til opfølgning
- Under research
- Artikelidé
- Publiceret
- Irrelevant
- Arkiveret

Brugeren skal kunne:

- Tilføje noter.
- Registrere kontaktpersoner.
- Angive opfølgningsdato.
- Tilføje egne tags.
- Samle flere fund i samme sag.
- Kopiere kildelinks.
- Eksportere egne noter og tilladte data.
- Markere flere fund på én gang.
- Markere alle fund som læst.

Eksport skal understøtte CSV, JSON og Excel.

### 15. Notifikationer

Understøt gratis browsernotifikationer, hvor browseren og den valgte infrastruktur tillader det.

Brugeren skal kunne vælge mellem:

- Ingen notifikationer.
- Alle nye fund.
- Kun fund over en bestemt relevansscore.
- Kun fund med høj aktivitet.
- Notifikationer fra udvalgte søgeprofiler.
- En samlet daglig oversigt.

Det skal være muligt at angive stilleperioder, eksempelvis mellem klokken 22 og 07.

### 16. Teknisk arkitektur

Anvend så vidt muligt følgende gratis teknologier.

| Komponent | Teknologi |
|---|---|
| Frontend | React og TypeScript |
| Styling | Tailwind CSS |
| Ikoner | Lucide React |
| Brugerfladekomponenter | shadcn/ui |
| Diagrammer | Recharts |
| Backend | Cloudflare Workers |
| Database | Cloudflare D1 |
| Planlagte scanninger | Cloudflare Cron Triggers |
| Hosting | Cloudflare Workers Static Assets |
| Lokal lagring | IndexedDB eller localStorage |
| Kildekode | Git |

Kontrollér de aktuelle gratisgrænser, inden arkitekturen fastlægges endeligt.

Den automatiske scanning skal kunne fortsætte, selvom browseren er lukket, og brugerens computer er slukket.

Implementér desuden:

- Privat adgang med sikker autentifikation.
- Sikker opbevaring af API-nøgler på serveren.
- Automatisk håndtering af API-kvoter.
- Fejlhåndtering.
- Genforsøg ved midlertidige fejl.
- Dubletkontrol.
- Log over scanninger.
- Manuel sikkerhedskopiering og gendannelse.
- Dansk tidszone med automatisk sommer- og vintertid.
- Dansk dato- og tidsformat.
- Modulopbygget integrationssystem.

Respektér platformenes regler om opbevaring, sletning og videreanvendelse af indhold.

### 17. Mobilversion

Webappen skal være fuldt responsiv og kunne installeres som en Progressive Web App på iPhone og andre kompatible enheder.

På mobilen skal der være en fastgjort bundmenu med fem funktioner:

- Overblik
- Søg
- Gemte
- Opfølgning
- Mere

Nyhedsfeedet skal udnytte hele skærmbredden. Statistik og øvrige informationskort skal tilpasses den mindre skærm.

Det skal være nemt at åbne en original kilde, gemme en historie og tilføje en note med én hånd.

### 18. Demonstrationsdata

Ved første opstart skal brugeren kunne vælge en demotilstand med realistiske, men tydeligt fiktive fund fra lokalområdet.

Demotilstanden skal demonstrere alle centrale funktioner.

Det skal være muligt at deaktivere demotilstanden og fjerne samtlige demonstrationsdata med ét klik.

Demonstrationsdata må aldrig blandes med virkelige fund. Simulerede scanninger og forbindelser skal altid fremgå tydeligt.

### 19. Levering

Lever en komplet webapp med:

- Færdigt og gennemarbejdet design.
- Komplet kildekode.
- Funktionel frontend og backend.
- Database og databasestruktur.
- Installationsvejledning på dansk.
- Trinvis vejledning til gratis hosting.
- Vejledning til oprettelse af relevante API-adgange.
- Eksempel på miljøvariabler uden hemmelige nøgler.
- Dokumentation af gratisgrænser.
- Beskrivelse af kendte begrænsninger.
- Test af centrale funktioner.
- En samlet ZIP-fil med hele projektet.

Alle knapper skal have en reel funktion. Hvis en integration kræver ekstern godkendelse, skal den vises som afventende, indtil forbindelsen faktisk virker.

**Prioritér først og fremmest et visuelt gennemarbejdet design, journalistisk anvendelighed, direkte adgang til originale kilder og fuldstændig gratis drift. Webappen skal være så enkel og indbydende, at journalisten får lyst til at åbne den hver morgen som en fast del af arbejdsdagen.**
