export const STATUSSER = ['ulaest', 'laest', 'interessant', 'opfoelgning', 'research', 'artikelide', 'publiceret', 'irrelevant', 'arkiveret'] as const
export type Status = (typeof STATUSSER)[number]
export const STATUSNAVN: Record<Status, string> = {
  ulaest: 'Ulæst', laest: 'Læst', interessant: 'Interessant', opfoelgning: 'Til opfølgning', research: 'Under research',
  artikelide: 'Artikelidé', publiceret: 'Publiceret', irrelevant: 'Irrelevant', arkiveret: 'Arkiveret',
}
/** Statusser, som tager fundet ud af det daglige feed */
export const ARKIVSTATUS: readonly Status[] = ['publiceret', 'irrelevant', 'arkiveret']

export const VISNINGER = ['alle', 'nye', 'doegn', 'gemte', 'opfoelgning', 'arkiv', 'profil', 'soeg'] as const
export type Visning = (typeof VISNINGER)[number]

export interface Grund { tekst: string; point: number; slags: 'sted' | 'signal' | 'aktivitet' | 'andet'; /** Ord, der skal fremhæves */ ord?: string[] }
export interface Fund {
  id: number; platform: string; url: string; traadUrl: string | null
  afsenderNavn: string | null; afsenderHandle: string | null; afsenderUrl: string | null; forum: string | null
  overskrift: string | null; tekst: string | null; offentliggjort: string | null; registreret: string
  svar: number | null; reaktioner: number | null; delinger: number | null
  manuel: boolean; slettet: string | null; score: number | null; forklaring: Grund[] | null; hoejAktivitet: boolean
  status: Status; gemt: boolean; opfoelgning: string | null
  antalNoter: number; tags: string[]; match: { profil: number; ord: string }[]; personer: { id: number; navn: string }[]
  billede: string | null; linkTitel: string | null; linkUrl: string | null
}
export interface Note { id: number; tekst: string; oprettet: string; aendret: string }
export interface Detalje { fund: Fund; noter: Note[] }
export interface Profil { id: number; navn: string; farve: string; ulaeste: number }

/** Platform-id, eller et af de faste filtre */
export type Filter = 'alle' | 'ulaeste' | 'manuel' | 'aktivitet' | 'relevans' | `p:${string}` | `s:${Status}`
export interface Spoergsmaal { visning: Visning; filter: Filter; profil?: number; q?: string; fra?: string }
export interface Side { fund: Fund[]; naeste: string | null }
export interface Overblik {
  nye: number; doegn: number; gemte: number; opfoelgning: number
  platforme: string[]; harManuel: boolean; harAktivitet: boolean; harRelevans: boolean
  profiler: Profil[]; emner: { ord: string; antal: number }[]; scan: { satOp: boolean; seneste: string | null; fejl: string | null; paaPause: boolean }; kommende: { id: number; titel: string; dato: string }[]
}
export interface Aendring { status?: Status; gemt?: boolean; opfoelgning?: string | null }
export interface Foer { id: number; status: Status; gemt: boolean; opfoelgning: string | null }
export interface NytFund { url: string; tekst?: string; overskrift?: string; afsender?: string; forum?: string; offentliggjort?: string }
export interface Indstillinger { navn: string }

export type OrdMatch = 'helt_ord' | 'starter_med' | 'frase'
export interface Ord { ord: string; match: OrdMatch; rolle: 'mindst_et' | 'ogsaa' | 'stoette' | 'ikke'; flertydigt?: boolean; undtagelser?: string[] }
export interface ProfilInd {
  navn: string; beskrivelse?: string | null; farve: string; aktiv: boolean
  /** Ordene er stednavne. Kun de profiler kan bruges som områder i andre */
  erSted: boolean
  /** Fundet skal også nævne et sted fra en af disse profiler */
  stederFra: number[]
  sprog: 'da' | 'alle'; ord: Ord[]
}
export interface ProfilFuld extends ProfilInd { id: number }
export interface Vaegte { sted: number; signal: number; person: number; aktivitet: number; ord: number; alder: number }
export interface Personregel { id: number; navn: string; navneformer: string[]; flertydigt: boolean; aktiv: boolean; kommune: string | null; parti: string | null }
export interface Regelsaet { profiler: ProfilFuld[]; personer: Personregel[]; signal: Ord[]; institution: Ord[]; vaegte: Vaegte; normalSvar: number | null }
export interface Relevans { vaegte: Vaegte; signal: Ord[]; institution: Ord[] }
export interface Logpost { id: number; tid: string; resultat: string; soegninger: number; nye: number; fejl: string | null }
/** Hvornår der søges automatisk. Scan nu virker altid */
export type Scanplan = 'dag' | 'time' | 'aldrig'
export interface Integration {
  satOp: boolean; paaPause: boolean; konto: string | null; fejl: string | null; venterTil: string | null; seneste: string | null
  opgaver: number; plan: Scanplan; rundetid: number; igang: number; forbrug: { navn: string; antal: number; graense: number | null }[]; log: Logpost[]
  ignorerede: { id: number; navn: string }[]; oprydning: { irrelevant: number; laest: number }
}
export interface Proeve { id: number; titel: string; tekst: string; tid: string | null; sprog: string[] | null; manuel: boolean }
export interface Trin { tilbage: number; nye: number; fejl: string | null }

export interface Platform { id: string; navn: string; farve: string | null; soegeskabelon: string | null; vaert: string | null; egen: boolean; typer: { id: number; navn: string }[] }
/** 0 betyder hverdage. Ellers antal dage mellem gennemgange */
export const HYPPIGHEDER: [number, string][] = [[1, 'Hver dag'], [0, 'Hverdage'], [2, 'Hver 2. dag'], [3, 'Hver 3. dag'], [7, 'En gang om ugen'], [14, 'Hver 14. dag'], [30, 'En gang om måneden']]
export const PRIORITETER: [number, string][] = [[1, 'Høj'], [2, 'Almindelig'], [3, 'Lav']]
export const KATEGORIER = ['Lokale borgergrupper', 'Landsbyer', 'Politik', 'Forældre og skoler', 'Trafik', 'Kultur', 'Erhverv', 'Foreninger', 'Boligområder', 'Protest- og interessegrupper']
export type Resultat = 'gennemgaaet' | 'sprunget_over'
export interface Kilde {
  id: number; navn: string; url: string; platform: string; typeId: number; type: string; omraade: string | null; kategori: string | null
  prioritet: number; hyppighed: number; medlemmer: number | null; noter: string | null; aktiv: boolean; personProfilId: number | null
  /** Dansk dag, hvor kilden skal ses næste gang */
  naeste: string
  /** Seneste gang den blev gennemgået */
  sidst: string | null
  idag: Resultat | null
}
export interface KildeInd { navn: string; url: string; typeId: number; omraade?: string | null; kategori?: string | null; prioritet?: number; hyppighed?: number; medlemmer?: number | null; noter?: string | null; aktiv?: boolean; personProfilId?: number | null }
export interface Kildeside { kilder: Kilde[]; platforme: Platform[] }
export interface PlatformInd { navn: string; farve?: string | null; soegeskabelon?: string | null; vaert?: string | null }
export interface PersonProfil { id: number; url: string; platform: string; paaRunden: boolean; foelg: Foelg }
/** Sådan følges en Bluesky-profil automatisk */
export type Foelg = 'nej' | 'match' | 'alt'
export interface Person { id: number; navn: string; rolle: string | null; parti: string | null; kommune: string | null; profiler: PersonProfil[]; navneformer: string[]; flertydigt: boolean; aktiv: boolean }
export interface PersonInd { navn: string; rolle?: string | null; parti?: string | null; kommune?: string | null; profiler?: string[]; navneformer?: string[]; flertydigt?: boolean; aktiv?: boolean; foelg?: Record<string, Foelg> }

export const HOEJ_RELEVANS = 60
export const SIDELAENGDE = 30

export class Brugerfejl extends Error {
  constructor(besked: string, public kode = 'fejl', public http = 400, public data?: unknown) { super(besked) }
}
