import type { Graenser } from '../../faelles/moenstre'
import type { Eksport, Ejer, Kontakt, KontaktInd, Sagsdetalje, Sagsside, Sagsstatus, Statistik, Aendring, Detalje, Foer, Indstillinger, Integration, KildeInd, Kildeside, Note, Person, PersonInd, PlatformInd, Proeve, ProfilFuld, ProfilInd, Relevans, Resultat, NytFund, Overblik, Side, Spoergsmaal, Trin } from '../../faelles/typer'

/** Alt, hvad brugerfladen må gøre med data. Findes i to udgaver: serveren og demoen. */
export interface Lager {
  readonly demo: boolean
  besoeg(): Promise<void>
  overblik(): Promise<Overblik>
  fund(s: Spoergsmaal): Promise<Side>
  et(id: number): Promise<Detalje>
  aendr(ider: number[], a: Aendring): Promise<Foer[]>
  gendan(foer: Foer[]): Promise<void>
  alleLaest(s: Spoergsmaal): Promise<Foer[]>
  tilfoej(n: NytFund): Promise<number>
  nyNote(ejer: Ejer, tekst: string): Promise<Note>
  retNote(id: number, tekst: string): Promise<Note>
  sletNote(id: number): Promise<void>
  tags(fund: number, tags: string[]): Promise<string[]>
  kilder(): Promise<Kildeside>
  nyeKilder(l: KildeInd[]): Promise<{ oprettet: number; fandtes: number }>
  retKilde(id: number, k: KildeInd): Promise<void>
  sletKilde(id: number): Promise<void>
  gennemgaa(id: number, r: Resultat): Promise<{ id: number; foer: string }>
  fortrydGennemgang(id: number, foer: string): Promise<void>
  nyPlatform(p: PlatformInd): Promise<string>
  retPlatform(id: string, p: PlatformInd): Promise<void>
  sletPlatform(id: string): Promise<void>
  personer(): Promise<Person[]>
  nyePersoner(l: PersonInd[]): Promise<number[]>
  retPerson(id: number, p: PersonInd): Promise<void>
  sletPerson(id: number): Promise<void>
  slet(ider: number[]): Promise<void>
  profiler(): Promise<ProfilFuld[]>
  gemProfil(id: number | null, p: ProfilInd): Promise<void>
  sletProfil(id: number): Promise<void>
  proeve(): Promise<Proeve[]>
  relevans(): Promise<Relevans>
  gemRelevans(r: Relevans | { nulstil: true }): Promise<Relevans>
  /** Vurderer en håndfuld fund på ny. Returnerer, hvor mange der mangler */
  omregn(): Promise<number>
  integration(): Promise<Integration>
  gemIntegration(i: { paaPause?: boolean; plan?: Integration['plan']; oprydning?: Partial<Integration['oprydning']> }): Promise<void>
  testBluesky(): Promise<{ konto: string; antal: number }>
  startScan(): Promise<{ antal: number }>
  scanTrin(): Promise<Trin>
  ignorer(fund: number): Promise<void>
  fjernIgnorer(id: number): Promise<void>
  sager(): Promise<Sagsside>
  sag(id: number): Promise<Sagsdetalje>
  nySag(s: { titel: string; ider?: number[]; forslag?: number }): Promise<number>
  retSag(id: number, s: { titel?: string; status?: Sagsstatus; opfoelgning?: string | null }): Promise<void>
  /** Opslagene bliver liggende. Sagens egne noter og kontakter slettes */
  sletSag(id: number): Promise<void>
  laegISag(id: number, ider: number[], forslag?: number): Promise<void>
  tagUdAfSag(id: number, ider: number[]): Promise<void>
  saetForslag(id: number, tilstand: 'ny' | 'afvist'): Promise<void>
  gemGraenser(g: Graenser): Promise<void>
  /** Leder efter mulige historier i de seneste fund */
  moenstre(): Promise<void>
  nyKontakt(ejer: Ejer, k: KontaktInd): Promise<Kontakt>
  retKontakt(id: number, k: KontaktInd): Promise<Kontakt>
  sletKontakt(id: number): Promise<void>
  statistik(dage: number): Promise<Statistik>
  /** alt=false giver kun fund, der er arbejdet med */
  eksport(alt: boolean): Promise<Eksport>
  kopi(): Promise<string>
  kopiTaget(): Promise<void>
  laegKopiInd(maade: 'flet' | 'erstat', data: string): Promise<Record<string, number>>
  indstillinger(): Promise<Indstillinger>
  gemIndstillinger(i: Indstillinger): Promise<Indstillinger>
}
