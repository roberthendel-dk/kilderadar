import type { Ord, ProfilFuld, Vaegte } from './typer'
import { laesOrd } from './regler'

/** Startindhold. Indgår i migrering 3 og må derfor ikke ændres. Brugeren retter alt i appen. */
const o = (rolle: Ord['rolle'], s: string): Ord[] => s.split(',').map(x => {
  const [ord, ...u] = x.trim().split(' undtagen '), fl = ord.endsWith('?')
  return { ...laesOrd(fl ? ord.slice(0, -1) : ord)!, rolle, flertydigt: fl, undtagelser: u.flatMap(y => y.split('/')) }
})
const STOETTE = 'kommune*, kommunal*, byråd*, borgmester*, politi*, brand*, skole*, børnehave*, borger*, beboer*, trafik*, lokalplan*, by, byen, landsby*, sygehus*, station, torv*, havn*'
const p = (id: number, navn: string, farve: string, beskrivelse: string, erSted: boolean, ord: Ord[]): ProfilFuld => ({ id, navn, farve, beskrivelse, aktiv: true, erSted, stederFra: erSted ? [] : [1, 2], sprog: 'da', interval: 60, ord })

export const STANDARDPROFILER: ProfilFuld[] = [
  p(1, 'Næstved', '#7353E8', 'Byer og steder i Næstved Kommune', true, [...o('mindst_et', 'Næstved?, Naestved?, Fensmark, Glumsø, Fuglebjerg, Herlufmagle, Karrebæksminde, Karrebæk, Hyllinge?, Sandved, Rønnebæk, Mogenstrup?, Holme-Olstrup, Tappernøje, Brøderup, Toksværd'), ...o('stoette', STOETTE), ...o('ikke', 'boligannonce, salg, køb, udlejning')]),
  p(2, 'Faxe', '#FF8B5E', 'Byer og steder i Faxe Kommune', true, [...o('mindst_et', 'Faxe?, Fakse?, Faxe Ladeplads, Haslev, Karise, Rønnede, Dalby?, Terslev'), ...o('stoette', STOETTE), ...o('ikke', 'boligannonce, salg, køb, udlejning, Faxe Kondi, Faxe Bryggeri')]),
  p(3, 'Kommunalpolitik', '#3E9BE8', 'Politik og forvaltning i dækningsområdet', false, o('mindst_et', 'kommune*, kommunal*, byråd*, borgmester*, udvalg, udvalget, udvalgsmøde*, udvalgsformand*, lokalplan*, budget*, besparelse*, borgermøde*, dagsorden*')),
  p(4, '112 og trafik', '#E5566B', 'Ulykker, politi, brand og trafik', false, o('mindst_et', 'ulykke* undtagen ulykkelig, uheld*, brand, brande, branden, brandvæsen*, ildebrand*, politi* undtagen politik/politisk, røveri*, indbrud*, afspærr*, spærret, kollision*, motorvej*, eftersøg*, kryds, krydset, trafik*')),
  p(5, 'Skoler og børn', '#E3B02F', 'Skoler, daginstitutioner og børneliv', false, o('mindst_et', 'skole*, folkeskole*, friskole*, børnehave*, børnehus*, vuggestue*, daginstitution*, dagpleje*, sfo, elev, elever, eleverne, mistrivsel*')),
  p(6, 'Kultur og arrangementer', '#4DC58B', 'Koncerter, udstillinger og byliv', false, o('mindst_et', 'koncert*, nytårskoncert*, julekoncert*, festival*, teater*, udstilling*, museum*, museet, bibliotek*, byfest*, loppemarked*, foredrag*, forsamlingshus*')),
]
export const STANDARDSIGNAL: Ord[] = o('mindst_et', 'fyring*, fyret, fyres, besparelse*, lukning*, lukker, lukkes, politianmeld*, underskrift*, borgermøde*, protest* undtagen protestant, skimmelsvamp*, skimmel, arbejdsmiljø*, mistrivsel*, byggesag*, aktindsigt*, forurening*, forurenet, konkurs*, nedriv*, demonstration*, demonstrer*, mistillid*, klage* undtagen klagesang, ulykke* undtagen ulykkelig, afspærr*')
export const STANDARDINSTITUTION: Ord[] = o('mindst_et', 'kommune, kommunen, kommunens, byråd*, borgmester*, udvalget, politiet, beredskab*, Region Sjælland, sygehus*, skolebestyrelse*, jobcenter*')
export const STANDARDVAEGTE: Vaegte = { sted: 30, signal: 25, person: 15, aktivitet: 15, ord: 10, alder: 5 }
