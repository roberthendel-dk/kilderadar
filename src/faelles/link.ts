import { Brugerfejl } from './typer'

export const PLATFORMNAVN: Record<string, string> = {
  bluesky: 'Bluesky', facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', linkedin: 'LinkedIn', x: 'X', youtube: 'YouTube', reddit: 'Reddit', web: 'Anden webside',
}
const VAERTER: [string, string[]][] = [
  ['bluesky', ['bsky.app']], ['facebook', ['facebook.com', 'fb.com', 'fb.watch']], ['instagram', ['instagram.com']],
  ['tiktok', ['tiktok.com']], ['linkedin', ['linkedin.com', 'lnkd.in']], ['x', ['x.com', 'twitter.com']],
  ['youtube', ['youtube.com', 'youtu.be']], ['reddit', ['reddit.com', 'redd.it']],
]
const SPORING = /^(utm_.+|fbclid|igsh|igshid|gclid|si|mibextid|rdid|share_id|__tn__|__cft__.*|ref|ref_src|ref_url|_r|_t)$/

/** Renser et link og gætter platformen ud fra adressen alene. Siden hentes ikke. */
export function laesLink(raa: string, egne: { id: string; vaert: string | null }[] = []): { url: string; platform: string } {
  let s = raa.trim()
  if (s && !/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s
  let u: URL
  try { u = new URL(s) } catch { throw new Brugerfejl('Det ligner ikke et link. Kopiér hele adressen fra browseren.', 'ugyldigt_link') }
  if (u.protocol === 'http:') u.protocol = 'https:'
  if (u.protocol !== 'https:' || !u.hostname.includes('.') || u.username || u.password)
    throw new Brugerfejl('Linket skal være en almindelig webadresse, der starter med https://', 'ugyldigt_link')
  if (u.href.length > 2048) throw new Brugerfejl('Linket er for langt.', 'ugyldigt_link')
  u.hash = ''
  for (const k of [...u.searchParams.keys()]) if (SPORING.test(k)) u.searchParams.delete(k)
  const paa = (h: string) => u.hostname === h || u.hostname.endsWith('.' + h)
  const kendt = VAERTER.find(([, v]) => v.some(paa))?.[0]
  // Kun hos de kendte platforme ved vi, at adressen virker uden www. Andre sider får lov at beholde den
  if (kendt) u.hostname = u.hostname.replace(/^(www|m|mobile|web)\./, '')
  const platform = kendt ?? egne.find(e => e.vaert && paa(e.vaert))?.id ?? 'web'
  return { url: u.href.replace(/\/$/, ''), platform }
}

const TYPER: [string, RegExp, string][] = [
  ['facebook', /^\/groups\//, 'Gruppe'], ['facebook', /^\/(events|[^/]+\/events)/, 'Begivenheder'], ['facebook', /^\/(search|hashtag)/, 'Søgning'], ['facebook', /^\/(profile\.php|people\/)/, 'Profil'], ['facebook', /./, 'Side'],
  ['instagram', /^\/explore\/tags/, 'Hashtag'], ['instagram', /^\/explore\/locations/, 'Sted'], ['instagram', /^\/explore/, 'Søgning'], ['instagram', /./, 'Profil'],
  ['tiktok', /^\/tag\//, 'Hashtag'], ['tiktok', /^\/search/, 'Søgning'], ['tiktok', /./, 'Profil'],
  ['linkedin', /^\/(company|school|showcase)/, 'Virksomhedsside'], ['linkedin', /^\/groups/, 'Gruppe'], ['linkedin', /^\/search/, 'Søgning'], ['linkedin', /./, 'Profil'],
  ['x', /^\/i\/lists|\/lists\//, 'Liste'], ['x', /^\/hashtag/, 'Hashtag'], ['x', /^\/search/, 'Søgning'], ['x', /./, 'Profil'],
  ['youtube', /^\/playlist/, 'Playliste'], ['youtube', /^\/results/, 'Søgning'], ['youtube', /./, 'Kanal'],
  ['reddit', /^\/search|\/search/, 'Søgning'], ['reddit', /./, 'Subreddit'],
  ['bluesky', /\/feed\//, 'Feed'], ['bluesky', /\/lists\//, 'Liste'], ['bluesky', /^\/(search|hashtag)/, 'Søgning'], ['bluesky', /./, 'Profil'],
  ['web', /forum|debat/, 'Forum'], ['web', /./, 'Hjemmeside'],
]
/** Gætter kildetypen ud fra adressen. Kan altid rettes af brugeren. */
export function gaetType(url: string, platform: string): string {
  const u = new URL(url), s = platform === 'web' ? u.hostname + u.pathname : u.pathname
  return TYPER.find(([p, r]) => p === platform && r.test(s))?.[2] ?? 'Side'
}
/** Et brugbart navn, når der ikke er skrevet et */
export function navnFraLink(url: string): string {
  const u = new URL(url), q = u.searchParams.get('q') ?? u.searchParams.get('keywords') ?? u.searchParams.get('search_query')
  if (q) return `Søgning: ${q}`
  const d = u.pathname.split('/').filter(Boolean).filter(x => !/^(groups|company|profile|channel|c|r|tag|explore|tags|user|in|people|school|i|lists)$/.test(x))
  let s = d[0] ?? ''
  try { s = decodeURIComponent(s) } catch {}
  return s && !/^\d+$/.test(s) && !/\.php$/.test(s) ? s : u.hostname.replace(/^www\./, '')
}
export interface Linje { raa: string; navn: string; url: string; platform: string; type: string; fejl: string | null }
/** Én kilde pr. linje: navn og link i vilkårlig rækkefølge */
export function laesListe(tekst: string, egne: { id: string; vaert: string | null }[] = []): Linje[] {
  return tekst.split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 200).map(raa => {
    const m = raa.match(/https?:\/\/[^\s;|]+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s;|]*)?/i)
    if (!m) return { raa, navn: raa, url: '', platform: 'web', type: '', fejl: 'Der er ikke noget link på linjen' }
    const navn = (raa.slice(0, m.index) + ' ' + raa.slice(m.index! + m[0].length)).replace(/^[\s;|,:–-]+|[\s;|,:–-]+$/g, '').replace(/\s+/g, ' ')
    try { const { url, platform } = laesLink(m[0].replace(/[,.]$/, ''), egne); return { raa, navn: navn || navnFraLink(url), url, platform, type: gaetType(url, platform), fejl: null } }
    catch (e) { return { raa, navn: navn || raa, url: '', platform: 'web', type: '', fejl: (e as Error).message } }
  })
}
