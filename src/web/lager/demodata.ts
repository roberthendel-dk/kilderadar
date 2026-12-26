import type { Fund, Grund, Kilde, Note, Person, Platform, Profil } from '../../faelles/typer'
import { PLATFORMNAVN } from '../../faelles/link'
import { PLATFORMTYPER } from '../../faelles/platforme'
import { naesteDag } from '../../faelles/runde'
import { dag, plusDage } from '../../faelles/tid'

export const DEMOPROFILER: Omit<Profil, 'ulaeste'>[] = [
  { id: 1, navn: 'Næstved', farve: '#7353E8' }, { id: 2, navn: 'Faxe', farve: '#FF8B5E' }, { id: 3, navn: 'Kommunalpolitik', farve: '#3E9BE8' },
  { id: 4, navn: '112 og trafik', farve: '#E5566B' }, { id: 5, navn: 'Skoler og børn', farve: '#E3B02F' }, { id: 6, navn: 'Kultur og arrangementer', farve: '#4DC58B' },
]
const sted = (s: string, p = 30): Grund => ({ tekst: `Sted: ${s}`, point: p, slags: 'sted' })
const sig = (s: string, p = 25): Grund => ({ tekst: `Signalord: ${s}`, point: p, slags: 'signal' })
const akt = (s: string, p: number): Grund => ({ tekst: `Aktivitet: ${s}`, point: p, slags: 'aktivitet' })
const and = (s: string, p: number): Grund => ({ tekst: s, point: p, slags: 'andet' })

type K = Partial<Fund> & { t: number; n?: string[] }
/** Alle personer, grupper og hændelser er opdigtede. t er timer siden. */
const RAA: K[] = [
  { t: .4, afsenderNavn: 'Mette Skovgård', afsenderHandle: '@mskov.eksempel', tekst: 'Ved nogen, hvorfor Lærkebakkens Børnehus lukker før tid?\nVi har fået brev i dag om lukning af børnehuset allerede til marts. Der er 40 børn, og ingen kan svare på, hvor de skal hen. Flere forældre i Fensmark vil samles til et borgermøde på torsdag.', svar: 23, reaktioner: 41, delinger: 12, hoejAktivitet: true, match: [{ profil: 1, ord: 'Fensmark' }, { profil: 5, ord: 'børnehus*' }, { profil: 5, ord: 'lukning' }, { profil: 1, ord: 'borgermøde' }], forklaring: [sted('Fensmark'), sig('lukning, borgermøde'), akt('23 svar på 11 minutter', 11), and('To søgeord ud over stedet', 7), and('Opslaget er under 6 timer gammelt', 5)] },
  { t: 1.2, platform: 'facebook', manuel: true, forum: 'Os i Klinteby', afsenderNavn: 'Bent (fornavn i gruppen)', overskrift: 'Bækken ved Møllevej er helt orange', tekst: 'Bækken ved Møllevej er helt orange igen her til morgen, og det lugter. Er der nogen, der har ringet til kommunen? Mistanke om forurening ved Haslev.', status: 'interessant', match: [{ profil: 2, ord: 'Haslev' }, { profil: 2, ord: 'forurening' }], forklaring: [sted('Haslev', 35), sig('forurening', 30), and('Opslaget er under 6 timer gammelt', 6)], n: ['Ring til miljøafdelingen, når de åbner kl. 9. Spørg, om der er taget vandprøver.'], tags: ['miljø'] },
  { t: 3, afsenderNavn: 'Sofie Agger', afsenderHandle: '@sagger.eksempel', tekst: 'Er strømmen også gået i Mogenstrup? Her har der været mørkt siden klokken fem.', svar: 14, reaktioner: 6, delinger: 2, match: [{ profil: 1, ord: 'Mogenstrup' }], forklaring: [sted('Mogenstrup'), akt('over normalen', 9), and('Opslaget er under 6 timer gammelt', 5)] },
  { t: 11, afsenderNavn: 'Jonas Riis', afsenderHandle: '@jriis.eksempel', tekst: 'Tredje ulykke på en måned i det samme kryds uden for Næstved. Kommunen sagde i sommer, at der ville komme lys. Der er stadig kun to vigepligtsskilte.', svar: 9, reaktioner: 28, delinger: 6, status: 'opfoelgning', opf: 0, match: [{ profil: 1, ord: 'Næstved' }, { profil: 4, ord: 'ulykke' }, { profil: 4, ord: 'kryds' }], forklaring: [sted('Næstved, med støtteordet kommunen'), sig('ulykke'), akt('over normalen', 7), and('Opslaget er under 24 timer gammelt', 4)], n: ['Søg aktindsigt i trafiktællinger og borgerhenvendelser om krydset.', 'Tal med en nabo. Måske ham, der skrev opslaget?'], tags: ['trafik', 'aktindsigt'] } as K,
  { t: 14, afsenderNavn: 'Karrebæk Kystlaug', afsenderHandle: '@kystlaug.eksempel', tekst: 'Så er underskrifterne afleveret: 612 navne mod det nye parkeringsgebyr i Karrebæksminde. Nu venter vi på svar fra udvalget.', svar: 4, reaktioner: 17, delinger: 3, status: 'laest', gemt: true, match: [{ profil: 1, ord: 'Karrebæksminde' }, { profil: 3, ord: 'udvalget' }], forklaring: [sted('Karrebæksminde'), and('Institution: udvalget', 15), akt('normal', 3), and('Opslaget er under 24 timer gammelt', 4)] },
  { t: 16, afsenderNavn: 'Anna Lund', afsenderHandle: '@annal.eksempel', tekst: 'Gratis nytårskoncert i forsamlingshuset i Rønnede på mandag. Koret mangler stadig to tenorer, hvis nogen har mod på det.', svar: 1, reaktioner: 8, delinger: 1, status: 'laest', match: [{ profil: 2, ord: 'Rønnede' }, { profil: 6, ord: 'koncert' }], forklaring: [sted('Rønnede'), akt('lav', 1), and('Ét søgeord ud over stedet', 3), and('Opslaget er under 24 timer gammelt', 4)] },
  { t: 20, platform: 'instagram', manuel: true, afsenderNavn: 'klinteby_bryggeri', overskrift: 'Vi lukker bryggeriet til februar', tekst: null, status: 'artikelide', gemt: true, opf: 2, n: ['Familien har drevet det i tre generationer. Portræt?'], tags: ['erhverv', 'portræt'], match: [] } as K,
  { t: 27, afsenderNavn: 'Peter Holm Dalgas', afsenderHandle: '@phdalgas.eksempel', tekst: 'Byrådet i Faxe skal i januar tage stilling til besparelser på biblioteksbusserne. Forslaget kan ses i dagsordenen, punkt 14.', svar: 6, reaktioner: 11, delinger: 9, match: [{ profil: 2, ord: 'Faxe' }, { profil: 3, ord: 'byrådet' }, { profil: 3, ord: 'besparelser' }], forklaring: [sted('Faxe, med støtteordet byrådet'), sig('besparelser'), and('Institution: byrådet', 15), akt('normal', 4), and('Opslaget er under to døgn gammelt', 2)] },
  { t: 33, afsenderNavn: 'Slettet', afsenderHandle: null, tekst: null, slettet: 'x', status: 'research', n: ['Opslaget handlede om skimmelsvamp i klublokalet. Afsenderen vil gerne tale, men ikke med navn.'], tags: ['skimmelsvamp'], match: [{ profil: 1, ord: 'Fuglebjerg' }] },
  { t: 40, platform: 'web', manuel: true, forum: 'Landsbyforum', afsenderNavn: 'Formanden', overskrift: 'Kan vi redde købmanden?', tekst: 'Der er indkaldt til møde i forsamlingshuset. Hvis 150 køber en andel, kan butikken i Glumsø fortsætte.', status: 'opfoelgning', opf: 4, match: [{ profil: 1, ord: 'Glumsø' }], forklaring: [sted('Glumsø', 35), and('Ét søgeord ud over stedet', 4)] } as K,
  { t: 51, afsenderNavn: 'Liv Brandt', afsenderHandle: '@livb.eksempel', tekst: 'Min søns skolebus er kommet for sent otte gange i december. Er vi de eneste i Herlufmagle, der har det problem?', svar: 17, reaktioner: 22, delinger: 4, hoejAktivitet: true, match: [{ profil: 1, ord: 'Herlufmagle' }, { profil: 5, ord: 'skole*' }], forklaring: [sted('Herlufmagle'), akt('17 svar på en time', 13), and('Emne: skoler og børn', 12), and('To søgeord ud over stedet', 7)] },
  { t: 70, afsenderNavn: 'Karise Loppecirkus', afsenderHandle: '@loppecirkus.eksempel', tekst: 'Stort loppemarked i Karise i morgen. Kom og gør et kup!', svar: 0, reaktioner: 3, delinger: 0, status: 'irrelevant', match: [{ profil: 2, ord: 'Karise' }], forklaring: [sted('Karise'), akt('lav', 0)] },
  { t: 96, afsenderNavn: 'Næstved Naturvenner', afsenderHandle: '@naturvenner.eksempel', tekst: 'Fire havørne på én gang ved Karrebæk Fjord i dag. Det har vi aldrig set før.', svar: 5, reaktioner: 64, delinger: 15, status: 'publiceret', gemt: true, match: [{ profil: 1, ord: 'Næstved' }], forklaring: [sted('Karrebæk Fjord'), akt('over normalen', 8)], n: ['Bragt som kort historie med foto fra foreningen.'] },
]

export function lavDemo(nu = new Date()): { fund: Fund[]; noter: (Note & { fund: number })[]; siden: string } {
  const noter: (Note & { fund: number })[] = [], min = (t: number, m: number) => new Date(+nu - t * 36e5 + m * 6e4).toISOString()
  const fund = RAA.map((k, i): Fund => {
    const { t, n, opf, ...f } = k as K & { opf?: number }, id = RAA.length - i
    n?.forEach(tekst => noter.push({ id: noter.length + 1, fund: id, tekst, oprettet: min(t, 20), aendret: min(t, 20) }))
    return {
      platform: 'bluesky', url: 'demo:' + id, traadUrl: f.svar ? 'demo:' + id : null, afsenderNavn: null, afsenderHandle: null, afsenderUrl: f.afsenderHandle ? 'demo:' + id : null, forum: null, overskrift: null, tekst: null,
      svar: null, reaktioner: null, delinger: null, manuel: false, hoejAktivitet: false, status: 'ulaest', gemt: false, tags: [], match: [], forklaring: null,
      ...f, id, offentliggjort: min(t, -11), registreret: min(t, 0), slettet: f.slettet ? min(1, 0) : null,
      score: f.forklaring ? f.forklaring.reduce((s, g) => s + g.point, 0) : null, opfoelgning: opf === undefined ? null : plusDage(dag(nu), opf), antalNoter: 0,
    }
  })
  return { fund, noter, siden: min(12, 0) }
}

let t = 0
export const DEMOPLATFORME: Platform[] = Object.entries(PLATFORMNAVN).map(([id, navn]) => ({
  id, navn, farve: null, soegeskabelon: PLATFORMTYPER[id][0] || null, vaert: null, egen: false, typer: PLATFORMTYPER[id].slice(1).map(navn => ({ id: ++t, navn })),
}))
// navn, platform, type, område, kategori, prioritet, hyppighed, dage siden sidst (0 = set i dag, null = aldrig)
const K: [string, string, string, string, string, number, number, number | null][] = [
  ['Os i Klinteby', 'facebook', 'Gruppe', 'Faxe', 'Landsbyer', 1, 1, 0], ['Hvad sker der ved Åsen?', 'facebook', 'Gruppe', 'Næstved', 'Lokale borgergrupper', 1, 1, 4], ['Naboer ved Åen', 'facebook', 'Gruppe', 'Næstved', 'Boligområder', 2, 2, 0],
  ['Borgere mod Omvejen', 'facebook', 'Gruppe', 'Næstved', 'Protest- og interessegrupper', 1, 1, 1], ['Klinteby Badelaug', 'facebook', 'Side', 'Faxe', 'Foreninger', 3, 7, 3], ['Debat i Klinteby', 'instagram', 'Hashtag', 'Faxe', 'Lokale borgergrupper', 2, 1, 1],
  ['Det grønne torv', 'instagram', 'Profil', 'Næstved', 'Kultur', 3, 3, 0], ['Søgning: Klinteby', 'tiktok', 'Søgning', 'Faxe', 'Lokale borgergrupper', 2, 2, 2], ['Lokalt erhvervsnetværk', 'linkedin', 'Virksomhedsside', 'Næstved', 'Erhverv', 2, 7, 8],
  ['Trafik ved Omvejen', 'x', 'Liste', 'Næstved', 'Trafik', 2, 1, 0], ['Klinteby TV', 'youtube', 'Kanal', 'Faxe', 'Kultur', 3, 7, 7], ['r/klinteby', 'reddit', 'Subreddit', 'Faxe', 'Lokale borgergrupper', 3, 3, 1], ['Landsbyforum', 'web', 'Forum', 'Næstved', 'Landsbyer', 2, 1, null],
  ['Ellen Falkenberg på Facebook', 'facebook', 'Side', 'Næstved', 'Politik', 1, 1, 1],
]
export function lavDemokilder(nu = new Date()): Kilde[] {
  return K.map(([navn, platform, type, omraade, kategori, prioritet, hyppighed, d], i) => {
    const s = d === null ? null : new Date(+nu - d * 864e5)
    return { id: i + 1, navn, url: 'demo:k' + (i + 1), platform, type, typeId: DEMOPLATFORME.find(p => p.id === platform)!.typer.find(x => x.navn === type)!.id, omraade, kategori, prioritet, hyppighed, medlemmer: null, noter: null, aktiv: true, personProfilId: null, naeste: s ? naesteDag(dag(s), hyppighed) : dag(nu), sidst: s?.toISOString() ?? null, idag: d === 0 ? 'gennemgaaet' : null }
  })
}
/** Opdigtede politikere og partier */
export const DEMOPERSONER: Person[] = [
  { id: 1, navn: 'Ellen Falkenberg', rolle: 'Formand for skoleudvalget', parti: 'Kystlisten', kommune: 'Næstved', profiler: [{ id: 1, url: 'demo:k14', platform: 'facebook', paaRunden: true }, { id: 2, url: 'demo:p2', platform: 'instagram', paaRunden: false }] },
  { id: 2, navn: 'Mogens Tranekær', rolle: 'Medlem af byrådet', parti: 'Landsbylisten', kommune: 'Faxe', profiler: [{ id: 3, url: 'demo:p3', platform: 'x', paaRunden: false }] },
]
