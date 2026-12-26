import type { Aendring, Detalje, Foer, Indstillinger, KildeInd, Kildeside, Note, Person, PersonInd, PlatformInd, Resultat, NytFund, Overblik, Side, Spoergsmaal } from '../../faelles/typer'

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
  nyNote(fund: number, tekst: string): Promise<Note>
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
  indstillinger(): Promise<Indstillinger>
  gemIndstillinger(i: Indstillinger): Promise<Indstillinger>
}
