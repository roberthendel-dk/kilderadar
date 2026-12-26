import { Brugerfejl, SAGSSTATUSSER, STATUSSER } from './typer'

/** Sikkerhedskopiens format. Læses og kontrolleres i browseren, før noget sendes til serveren */
export const KOPIFORMAT = 'kilderadar-kopi', KOPIVERSION = 1
const felter = {
  platforme: ['id', 'navn'], kildetyper: ['platform', 'navn'], profiler: ['navn', 'farve'], noegleord: ['profil', 'ord', 'rolle', 'match'], scoreregler: ['kategori'], personer: ['navn'], personprofiler: ['person', 'platform', 'url'],
  konti: ['ekstern_id', 'tilstand'], kilder: ['navn', 'url', 'platform', 'type'], fund: ['f', 'platform', 'ekstern', 'url', 'registreret', 'status', 'aendret'], match: ['f', 'profil', 'ord'], sager: ['titel', 'status', 'oprettet', 'aendret'],
  sagfund: ['sag', 'f'], noter: ['tekst', 'soegetekst', 'oprettet', 'aendret'], tags: ['f', 'navn'], kontakter: ['navn'], indstillinger: ['noegle', 'vaerdi'],
}
export type Kopitabel = keyof typeof felter
export const KOPITABELLER = Object.keys(felter) as Kopitabel[]
export interface Kopi { lavet: string; data: Record<Kopitabel, Record<string, unknown>[]> }

const afvis = (t: string): never => { throw new Brugerfejl(t) }
export function laesKopi(tekst: string): Kopi {
  let k: any
  try { k = JSON.parse(tekst) } catch { afvis('Filen kan ikke læses. Den er måske kun hentet halvt.') }
  if (k?.format !== KOPIFORMAT || typeof k.data !== 'object' || !k.data) afvis('Filen er ikke en sikkerhedskopi fra Kilderadar.')
  if (!Number.isInteger(k.version) || k.version > KOPIVERSION) afvis('Kopien er lavet i en nyere version af Kilderadar. Opdatér appen først.')
  if (typeof k.lavet !== 'string' || isNaN(Date.parse(k.lavet))) afvis('Kopien mangler en dato og er måske beskadiget.')
  const data = {} as Kopi['data']
  for (const t of KOPITABELLER) {
    const l = k.data[t]
    if (!Array.isArray(l)) afvis(`Kopien er beskadiget. Der mangler oplysninger om ${t}.`)
    for (const [i, r] of l.entries()) {
      const galt = () => afvis(`Kopien er beskadiget ved ${t}, nummer ${i + 1}. Intet er ændret.`)
      if (!r || typeof r !== 'object' || felter[t].some(f => typeof r[f] !== 'string' || !r[f] && f !== 'soegetekst')) galt()
      if ('url' in r && r.url !== null && !/^https?:\/\//i.test(r.url)) galt()
      if (t === 'fund' && !(STATUSSER as readonly string[]).includes(r.status)) galt()
      if (t === 'sager' && !(SAGSSTATUSSER as readonly string[]).includes(r.status)) galt()
      if ((t === 'noter' || t === 'kontakter') && !r.f === !r.sag) galt()
    }
    data[t] = l
  }
  return { lavet: k.lavet, data }
}

/** Databasen tager højst 2 MB ad gangen, så lange lister deles */
export function pakKopi(k: Kopi, maks = 900_000): string {
  const ud: string[] = []
  for (const t of KOPITABELLER) {
    let bid: string[] = [], n = 0
    const slut = () => { if (bid.length) ud.push(`${t}[${bid.join(',')}]`); bid = []; n = 0 }
    for (const r of k.data[t]) { const s = JSON.stringify(r); if (n + s.length > maks) slut(); bid.push(s); n += s.length }
    slut()
  }
  return ud.join('\n')
}
