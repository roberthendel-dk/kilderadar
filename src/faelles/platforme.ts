import { Brugerfejl, type PlatformInd } from './typer'

/** Søgeadresse og kildetyper ved start. Indgår i migrering 2 og må derfor ikke ændres. Lav en ny migrering i stedet. */
export const PLATFORMTYPER: Record<string, string[]> = {
    bluesky: ['https://bsky.app/search?q={q}', 'Profil', 'Feed', 'Liste', 'Søgning'], facebook: ['https://www.facebook.com/search/posts?q={q}', 'Gruppe', 'Side', 'Profil', 'Begivenheder', 'Søgning'],
    instagram: ['https://www.instagram.com/explore/search/keyword/?q={q}', 'Profil', 'Hashtag', 'Sted', 'Søgning'], tiktok: ['https://www.tiktok.com/search?q={q}', 'Profil', 'Hashtag', 'Søgning'],
    linkedin: ['https://www.linkedin.com/search/results/content/?keywords={q}', 'Virksomhedsside', 'Profil', 'Gruppe', 'Søgning'], x: ['https://x.com/search?q={q}&f=live', 'Profil', 'Liste', 'Hashtag', 'Søgning'],
    youtube: ['https://www.youtube.com/results?search_query={q}', 'Kanal', 'Playliste', 'Søgning'], reddit: ['https://www.reddit.com/search/?q={q}&sort=new', 'Subreddit', 'Søgning'], web: ['', 'Forum', 'Debatside', 'Hjemmeside', 'Andet'],
  }

const kort = (s: unknown, n: number) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, n) : null)

export function laesPlatform(p: PlatformInd) {
  const navn = kort(p?.navn, 40)
  if (!navn) throw new Brugerfejl('Platformen mangler et navn.')
  const s = kort(p.soegeskabelon, 500)
  if (s && (!/^https:\/\/[^/{}\s]+\/\S*$/.test(s) || !s.includes('{q}'))) throw new Brugerfejl('Søgeadressen skal starte med https:// og indeholde {q}, hvor søgeordet skal stå.')
  const vaert = kort(p.vaert, 200)?.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '') ?? null
  if (vaert && !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(vaert)) throw new Brugerfejl('Skriv adressen som fx threads.com.')
  return { navn, farve: typeof p.farve === 'string' && /^#[0-9a-f]{6}$/i.test(p.farve) ? p.farve : null, soegeskabelon: s, vaert }
}
