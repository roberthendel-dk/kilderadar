import { Brugerfejl } from '../faelles/typer'

import type { BskyEnv } from './bluesky'

export interface Env extends BskyEnv { DB: D1Database; ADGANGSNOEGLE_HASH?: string }

const DAGE = 30, MAKS = 5, PAUSE_MIN = 15
const enc = new TextEncoder()
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
export const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)))

async function hmac(noegle: string, s: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(noegle), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(s)))
}
function ens(a: string, b: string) {
  let d = a.length ^ b.length
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1))
  return d === 0
}
export const facit = (env: Env) => {
  const h = env.ADGANGSNOEGLE_HASH?.trim().toLowerCase()
  return h && /^[0-9a-f]{64}$/.test(h) ? h : null
}

// Præfikset __Host- låser cookien til netop denne adresse, men kræver https
const navn = (r: Request) => (new URL(r.url).protocol === 'https:' ? '__Host-kr' : 'kr')
const cookie = (r: Request, v: string, sek: number) =>
  `${navn(r)}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sek}${navn(r) === 'kr' ? '' : '; Secure'}`
const token = (r: Request) =>
  r.headers.get('Cookie')?.split(/;\s*/).find(c => c.startsWith(navn(r) + '='))?.slice(navn(r).length + 1) ?? null

export async function login(r: Request, env: Env, noegle: unknown): Promise<string> {
  const rigtig = facit(env)
  if (!rigtig) throw new Brugerfejl('Adgangsnøglen er ikke sat op på Cloudflare endnu.', 'ikke_sat_op', 503)
  if (typeof noegle !== 'string' || noegle.length > 200) throw new Brugerfejl('Skriv din adgangsnøgle.', 'mangler')
  const nu = Date.now(), nuIso = new Date(nu).toISOString()
  // IP-adressen gemmes aldrig, kun en nøglet hash, som slettes igen
  const klient = await hmac(rigtig, r.headers.get('CF-Connecting-IP') ?? 'lokal')
  const f = await env.DB.prepare('SELECT antal,nulstilles FROM loginforsoeg WHERE klient_hmac=?').bind(klient).first<{ antal: number; nulstilles: string }>()
  const aktiv = f && f.nulstilles > nuIso ? f.antal : 0
  if (aktiv >= MAKS) throw new Brugerfejl(`For mange forkerte forsøg. Prøv igen om ${PAUSE_MIN} minutter.`, 'pause', 429)
  if (!ens(await sha256(noegle.trim()), rigtig)) {
    await env.DB.prepare('INSERT INTO loginforsoeg VALUES(?1,?2,?3) ON CONFLICT DO UPDATE SET antal=?2,nulstilles=?3')
      .bind(klient, aktiv + 1, new Date(nu + PAUSE_MIN * 6e4).toISOString()).run()
    throw new Brugerfejl('Nøglen er ikke rigtig. Kopiér den igen fra din adgangskodeadministrator.', 'forkert', 401)
  }
  const t = hex(crypto.getRandomValues(new Uint8Array(32)))
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessioner WHERE udloeber<?').bind(nuIso),
    env.DB.prepare('DELETE FROM loginforsoeg WHERE klient_hmac=? OR nulstilles<?').bind(klient, nuIso),
    env.DB.prepare('INSERT INTO sessioner VALUES(?,?,?)').bind(await sha256(t), nuIso, new Date(nu + DAGE * 864e5).toISOString()),
  ])
  return cookie(r, t, DAGE * 86400)
}

export async function erLoggetInd(r: Request, env: Env): Promise<boolean> {
  const t = token(r)
  if (!t || !facit(env)) return false
  return !!(await env.DB.prepare('SELECT 1 FROM sessioner WHERE token_hash=? AND udloeber>?').bind(await sha256(t), new Date().toISOString()).first())
}
export async function logUd(r: Request, env: Env, alle: boolean): Promise<string> {
  if (alle) await env.DB.prepare('DELETE FROM sessioner').run()
  else { const t = token(r); if (t) await env.DB.prepare('DELETE FROM sessioner WHERE token_hash=?').bind(await sha256(t)).run() }
  return cookie(r, '', 0)
}
