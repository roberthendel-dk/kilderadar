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
export function laesLink(raa: string): { url: string; platform: string } {
  let s = raa.trim()
  if (s && !/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s
  let u: URL
  try { u = new URL(s) } catch { throw new Brugerfejl('Det ligner ikke et link. Kopiér hele adressen fra browseren.', 'ugyldigt_link') }
  if (u.protocol === 'http:') u.protocol = 'https:'
  if (u.protocol !== 'https:' || !u.hostname.includes('.') || u.username || u.password)
    throw new Brugerfejl('Linket skal være en almindelig webadresse, der starter med https://', 'ugyldigt_link')
  if (u.href.length > 2048) throw new Brugerfejl('Linket er for langt.', 'ugyldigt_link')
  u.hostname = u.hostname.replace(/^(www|m|mobile|web)\./, '')
  u.hash = ''
  for (const k of [...u.searchParams.keys()]) if (SPORING.test(k)) u.searchParams.delete(k)
  const platform = VAERTER.find(([, v]) => v.some(h => u.hostname === h || u.hostname.endsWith('.' + h)))?.[0] ?? 'web'
  return { url: u.href.replace(/\/$/, ''), platform }
}
