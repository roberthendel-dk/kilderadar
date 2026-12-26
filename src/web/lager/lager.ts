import type { Aendring, Detalje, Foer, Indstillinger, Note, NytFund, Overblik, Side, Spoergsmaal } from '../../faelles/typer'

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
  indstillinger(): Promise<Indstillinger>
  gemIndstillinger(i: Indstillinger): Promise<Indstillinger>
}
