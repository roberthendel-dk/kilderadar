import type { Fund, Kontakt, Sagsstatus, Kilde, Note, Person, Platform, Regelsaet } from '../../faelles/typer'
import { PLATFORMNAVN } from '../../faelles/link'
import { PLATFORMTYPER } from '../../faelles/platforme'
import { goerKlar, vurder } from '../../faelles/regler'
import { STANDARDINSTITUTION, STANDARDPROFILER, STANDARDSIGNAL, STANDARDVAEGTE } from '../../faelles/standard'
import { naesteDag } from '../../faelles/runde'
import { dag, plusDage } from '../../faelles/tid'

type K = Partial<Fund> & { t: number; n?: string[] }
/** Alle personer, grupper og hændelser er opdigtede. t er timer siden. */
const RAA: K[] = [
  { t: .4, afsenderNavn: 'Mette Skovgård', afsenderHandle: '@mskov.eksempel', tekst: 'Ved nogen, hvorfor Lærkebakkens Børnehus lukker før tid?\nVi har fået brev i dag om lukning af børnehuset allerede til marts. Der er 40 børn, og ingen kan svare på, hvor de skal hen. Flere forældre i Fensmark vil samles til et borgermøde på torsdag.', svar: 23, reaktioner: 41, delinger: 12 },
  { t: 1.2, platform: 'facebook', manuel: true, forum: 'Os i Klinteby', afsenderNavn: 'Bent (fornavn i gruppen)', overskrift: 'Bækken ved Møllevej er helt orange', tekst: 'Bækken ved Møllevej er helt orange igen her til morgen, og det lugter. Er der nogen, der har ringet til kommunen? Mistanke om forurening ved Haslev.', status: 'interessant', n: ['Ring til miljøafdelingen, når de åbner kl. 9. Spørg, om der er taget vandprøver.'], tags: ['miljø'] },
  { t: 3, afsenderNavn: 'Sofie Agger', afsenderHandle: '@sagger.eksempel', tekst: 'Er strømmen også gået i Rønnebæk? Her har der været mørkt siden klokken fem.', svar: 14, reaktioner: 6, delinger: 2 },
  { t: 5, afsenderNavn: 'Rasmus Toft Eng', afsenderHandle: '@rtoft.eksempel', tekst: 'Nu også os. Vores datter skal flytte børnehave til marts, fordi børnehuset i Fensmark lukker. Vi fik det at vide i et brev uden varsel.', svar: 11, reaktioner: 19, delinger: 3 },
  { t: 7, afsenderNavn: 'Fensmark Forældrenetværk', afsenderHandle: '@fforaeldre.eksempel', tekst: 'Vi samler ind mod lukningen af børnehuset i Fensmark. Kom til borgermøde på torsdag klokken 19 i hallen, og tag naboen med.', svar: 6, reaktioner: 34, delinger: 21 },
  { t: 8, afsenderNavn: 'Dorte Kvist', afsenderHandle: '@dkvist.eksempel', tekst: 'Vi samler ind mod lukningen af børnehuset i Fensmark. Kom til borgermøde på torsdag klokken 19 i hallen, og tag naboen med!', svar: 0, reaktioner: 2, delinger: 0, status: 'laest' },
  { t: 11, afsenderNavn: 'Jonas Riis', afsenderHandle: '@jriis.eksempel', tekst: 'Tredje ulykke på en måned i det samme kryds uden for Næstved. Kommunen sagde i sommer, at der ville komme lys. Der er stadig kun to vigepligtsskilte.', svar: 9, reaktioner: 28, delinger: 6, status: 'opfoelgning', opf: 0, n: ['Søg aktindsigt i trafiktællinger og borgerhenvendelser om krydset.', 'Tal med en nabo. Måske ham, der skrev opslaget?'], tags: ['trafik', 'aktindsigt'] } as K,
  { t: 14, afsenderNavn: 'Karrebæk Kystlaug', afsenderHandle: '@kystlaug.eksempel', tekst: 'Så er underskrifterne afleveret: 612 navne mod det nye parkeringsgebyr i Karrebæksminde. Nu venter vi på svar fra udvalget.', svar: 4, reaktioner: 17, delinger: 3, status: 'laest', gemt: true },
  { t: 16, afsenderNavn: 'Anna Lund', afsenderHandle: '@annal.eksempel', tekst: 'Gratis nytårskoncert i forsamlingshuset i Rønnede på mandag. Koret mangler stadig to tenorer, hvis nogen har mod på det.', svar: 1, reaktioner: 8, delinger: 1, status: 'laest' },
  { t: 20, platform: 'instagram', manuel: true, afsenderNavn: 'klinteby_bryggeri', overskrift: 'Vi lukker bryggeriet til februar', tekst: null, status: 'artikelide', gemt: true, opf: 2, n: ['Familien har drevet det i tre generationer. Portræt?'], tags: ['erhverv', 'portræt'] } as K,
  { t: 27, afsenderNavn: 'Peter Holm Dalgas', afsenderHandle: '@phdalgas.eksempel', tekst: 'Byrådet i Faxe skal i januar tage stilling til besparelser på biblioteksbusserne. Forslaget kan ses i dagsordenen, punkt 14.', svar: 6, reaktioner: 11, delinger: 9 },
  { t: 33, afsenderNavn: 'Slettet', afsenderHandle: null, tekst: null, slettet: 'x', status: 'research', n: ['Opslaget handlede om skimmelsvamp i klublokalet. Afsenderen vil gerne tale, men ikke med navn.'], tags: ['skimmelsvamp'], match: [{ profil: 1, ord: 'Fuglebjerg' }] },
  { t: 40, platform: 'web', manuel: true, forum: 'Landsbyforum', afsenderNavn: 'Formanden', overskrift: 'Kan vi redde købmanden?', tekst: 'Der er indkaldt til møde i forsamlingshuset. Hvis 150 køber en andel, kan butikken i Glumsø fortsætte.', status: 'opfoelgning', opf: 4 } as K,
  { t: 51, afsenderNavn: 'Liv Brandt', afsenderHandle: '@livb.eksempel', tekst: 'Min søns skolebus er kommet for sent otte gange i december. Er vi de eneste i Herlufmagle, der har det problem?', svar: 17, reaktioner: 22, delinger: 4 },
  { t: 70, afsenderNavn: 'Karise Loppecirkus', afsenderHandle: '@loppecirkus.eksempel', tekst: 'Stort loppemarked i Karise i morgen. Kom og gør et kup!', svar: 0, reaktioner: 3, delinger: 0, status: 'irrelevant' },
  { t: 96, afsenderNavn: 'Næstved Naturvenner', afsenderHandle: '@naturvenner.eksempel', tekst: 'Fire havørne på én gang ved Karrebæk Fjord i dag. Det har vi aldrig set før.', svar: 5, reaktioner: 64, delinger: 15, status: 'publiceret', gemt: true, n: ['Bragt som kort historie med foto fra foreningen.'] },
]

/** Dukker op, når man trykker "Scan nu" i demoen */
const RESERVE: K[] = [
  { t: 0, afsenderNavn: 'Rikke Enemark', afsenderHandle: '@renemark.eksempel', tekst: 'Hele Storegade i Haslev er afspærret. Beboerne er gennet udenfor, og der står to brandbiler. Nogen, der ved noget?', svar: 12, reaktioner: 9, delinger: 5 },
  { t: 0, afsenderNavn: 'Tobias Lunding', afsenderHandle: '@tlunding.eksempel', tekst: 'Underskriftsindsamling mod nedrivning af den gamle smedje i Glumsø er i gang. 200 har skrevet under på to dage.', svar: 3, reaktioner: 14, delinger: 8 },
]

export const DEMOREGLER: Regelsaet = { profiler: STANDARDPROFILER, personer: [], signal: STANDARDSIGNAL, institution: STANDARDINSTITUTION, vaegte: STANDARDVAEGTE, normalSvar: 2 }
/** Demoen bruger de samme regler som den rigtige scanning */
export function vurderDemo(f: Fund, r: Regelsaet, nu = new Date()): Fund {
  if (f.slettet) return f
  const v = vurder(goerKlar(r), { tekst: [f.overskrift, f.tekst].filter(Boolean).join('\n'), tid: f.offentliggjort, svar: f.svar, reaktioner: f.reaktioner, delinger: f.delinger, manuel: f.manuel }, nu)
  return { ...f, match: v.match, personer: v.personer.map(id => ({ id, navn: r.personer.find(p => p.id === id)!.navn })), score: v.score, forklaring: v.score === null ? null : v.forklaring, hoejAktivitet: v.hoejAktivitet }
}
const NUL = { traadUrl: null, afsenderNavn: null, afsenderHandle: null, afsenderUrl: null, forum: null, overskrift: null, tekst: null, svar: null, reaktioner: null, delinger: null, manuel: false, hoejAktivitet: false, status: 'ulaest' as const, gemt: false, tags: [], match: [], personer: [], sager: [], forklaring: null, score: null, slettet: null, opfoelgning: null, antalNoter: 0, billede: null, linkTitel: null, linkUrl: null }
export function demoReserve(nr: number, id: number, r: Regelsaet, nu = new Date()): Fund | null {
  const k = RESERVE[nr]
  if (!k) return null
  const { t: _t, n: _n, ...f } = k
  return vurderDemo({ ...NUL, ...f, id, platform: 'bluesky', url: 'demo:' + id, traadUrl: 'demo:' + id, afsenderUrl: 'demo:' + id, offentliggjort: new Date(+nu - 9 * 6e4).toISOString(), registreret: nu.toISOString() }, r, nu)
}
export function lavDemo(nu = new Date()): { fund: Fund[]; noter: (Note & { fund: number })[]; siden: string } {
  const noter: (Note & { fund: number })[] = [], min = (t: number, m: number) => new Date(+nu - t * 36e5 + m * 6e4).toISOString()
  const fund = RAA.map((k, i): Fund => {
    const { t, n, opf, ...f } = k as K & { opf?: number }, id = RAA.length - i
    n?.forEach(tekst => noter.push({ id: noter.length + 1, fund: id, tekst, oprettet: min(t, 20), aendret: min(t, 20) }))
    return vurderDemo({
      ...NUL, platform: 'bluesky', url: 'demo:' + id, ...f, traadUrl: f.svar ? 'demo:' + id : null, afsenderUrl: f.afsenderHandle ? 'demo:' + id : null, id, offentliggjort: min(t, -11), registreret: min(t, 0),
      slettet: f.slettet ? min(1, 0) : null, opfoelgning: opf === undefined ? null : plusDage(dag(nu), opf),
    }, DEMOREGLER, nu)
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
  { id: 1, navn: 'Ellen Falkenberg', rolle: 'Formand for skoleudvalget', parti: 'Kystlisten', kommune: 'Næstved', profiler: [{ id: 1, url: 'demo:k14', platform: 'facebook', paaRunden: true, foelg: 'nej' }, { id: 2, url: 'demo:p2', platform: 'instagram', paaRunden: false, foelg: 'nej' }], navneformer: [], flertydigt: false, aktiv: true },
  { id: 2, navn: 'Mogens Tranekær', rolle: 'Medlem af byrådet', parti: 'Landsbylisten', kommune: 'Faxe', profiler: [{ id: 3, url: 'demo:p3', platform: 'x', paaRunden: false, foelg: 'nej' }, { id: 4, url: 'demo:p4', platform: 'bluesky', paaRunden: false, foelg: 'match' }], navneformer: [], flertydigt: false, aktiv: true },
]

export interface Demosag { id: number; titel: string; status: Sagsstatus; opfoelgning: string | null; oprettet: string; aendret: string; fund: number[] }
export function lavDemosager(fund: Fund[], nu = new Date()): { sager: Demosag[]; sagsnoter: (Note & { sag: number })[]; kontakter: (Kontakt & { fund?: number; sag?: number })[] } {
  const t = new Date(+nu - 9 * 36e5).toISOString(), f = (s: string) => fund.find(x => x.tekst?.includes(s) || x.overskrift?.includes(s))!.id
  return {
    sager: [{ id: 1, titel: 'Det farlige kryds ved Omvejen', status: 'research', opfoelgning: plusDage(dag(nu), 1), oprettet: t, aendret: t, fund: [f('Tredje ulykke')] }, { id: 2, titel: 'Bryggeriet, der lukker', status: 'artikelide', opfoelgning: null, oprettet: t, aendret: t, fund: [f('Vi lukker bryggeriet')] }],
    sagsnoter: [{ id: 1001, sag: 1, tekst: 'Vinkel: Hvad lovede kommunen i sommer, og hvad er der sket siden?', oprettet: t, aendret: t }],
    kontakter: [{ id: 1, sag: 1, navn: 'Lone Birk (opdigtet)', rolle: 'Nabo til krydset', telefon: null, mail: 'lone@eksempel.dk' }],
  }
}
