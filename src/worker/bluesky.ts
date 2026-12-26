import { sha256 } from './login'

export interface BskyEnv { BLUESKY_BRUGER?: string; BLUESKY_APP_ADGANGSKODE?: string; /** Kun til test */ BLUESKY_SERVER?: string }
export type Hent = (url: string, init?: RequestInit) => Promise<Response>
export type Fejlkode = 'login' | 'graense' | 'midlertidig' | 'format'
export class BskyFejl extends Error { constructor(public kode: Fejlkode, besked: string, public venterTil?: string) { super(besked) } }

export interface Opslag {
  uri: string; url: string; traadUrl: string | null; did: string; navn: string; handle: string; afsenderUrl: string
  tekst: string; tid: string; sprog: string[] | null; svar: number; reaktioner: number; delinger: number
  billede: string | null; linkTitel: string | null; linkUrl: string | null
}
const WEB = 'https://bsky.app/profile/'
const httpsEl = (u: unknown) => (typeof u === 'string' && u.startsWith('https://') ? u : null)
const FOELSOMT = /^(porn|sexual|nudity|graphic-media|gore|!hide|!warn)$/

export function laesOpslag(p: any): Opslag | null {
  const m = /^at:\/\/(did:[a-z0-9:._%-]+)\/app\.bsky\.feed\.post\/([A-Za-z0-9._~:-]+)$/.exec(p?.uri ?? '')
  if (!m || !p.author?.handle || !p.record) return null
  const r = p.record, ind = Date.parse(p.indexedAt), lavet = Date.parse(r.createdAt)
  // Afsenderens eget tidspunkt kan være forkert. Det må aldrig ligge efter det, Bluesky selv har set
  const tid = new Date(isNaN(lavet) ? ind : isNaN(ind) ? lavet : Math.min(lavet, ind))
  if (isNaN(+tid)) return null
  const e = p.embed?.media ?? p.embed, ex = p.embed?.external ?? p.embed?.media?.external
  const rod = /^at:\/\/(did:[^/]+)\/app\.bsky\.feed\.post\/([^/]+)$/.exec(r.reply?.root?.uri ?? '')
  const skjul = [...(p.labels ?? []), ...(p.author.labels ?? [])].some((l: any) => FOELSOMT.test(l?.val ?? ''))
  const url = `${WEB}${m[1]}/post/${m[2]}`
  return {
    uri: p.uri, url, traadUrl: rod ? `${WEB}${rod[1]}/post/${rod[2]}` : p.replyCount > 0 ? url : null, did: m[1], navn: String(p.author.displayName || p.author.handle).slice(0, 200), handle: '@' + p.author.handle, afsenderUrl: WEB + m[1],
    tekst: String(r.text ?? '').slice(0, 5000), tid: tid.toISOString(), sprog: Array.isArray(r.langs) ? r.langs.map(String) : null, svar: p.replyCount ?? 0, reaktioner: p.likeCount ?? 0, delinger: (p.repostCount ?? 0) + (p.quoteCount ?? 0),
    billede: skjul ? null : httpsEl(e?.images?.[0]?.thumb ?? e?.thumbnail ?? ex?.thumb), linkTitel: ex?.title ? String(ex.title).slice(0, 300) : null, linkUrl: httpsEl(ex?.uri),
  }
}

interface Session { hash: string; access: string; refresh: string; vaert: string; konto: string; did: string; login: number }
const SKRIV = 'INSERT INTO indstillinger VALUES(?,?) ON CONFLICT DO UPDATE SET vaerdi=excluded.vaerdi'

export const erSatOp = (e: BskyEnv) => !!(e.BLUESKY_BRUGER?.trim() && e.BLUESKY_APP_ADGANGSKODE?.trim())

export class Bluesky {
  kald = 0
  private s: Session | null = null
  private i: Promise<Session> | null = null
  constructor(private env: BskyEnv, private db: D1Database, private hent: Hent = (u, i) => fetch(u, i)) {}
  private get server() { return (this.env.BLUESKY_SERVER || 'https://bsky.social').replace(/\/$/, '') }

  private async spoerg(url: string, init: RequestInit): Promise<{ status: number; j: any }> {
    this.kald++
    let r: Response
    try { r = await this.hent(url, { ...init, signal: AbortSignal.timeout(8000) }) } catch { throw new BskyFejl('midlertidig', 'Bluesky svarede ikke.') }
    if (r.status === 429) {
      const n = Number(r.headers.get('ratelimit-reset')) * 1000, ra = Number(r.headers.get('retry-after')) * 1000, nu = Date.now()
      const til = n > nu ? n : nu + (ra > 0 ? ra : 5 * 6e4)
      throw new BskyFejl('graense', 'Bluesky beder om en pause.', new Date(Math.min(til, nu + 864e5)).toISOString())
    }
    if (r.status >= 500) throw new BskyFejl('midlertidig', `Bluesky havde en fejl (${r.status}).`)
    const j = await r.json().catch(() => null)
    if (j === null) throw new BskyFejl('format', 'Bluesky svarede med noget, appen ikke kan læse.')
    return { status: r.status, j }
  }
  private gem(s: Session) { this.s = s; return this.db.prepare(SKRIV).bind('bluesky_session', JSON.stringify(s)).run() }

  private async nySession(forny: boolean): Promise<Session> {
    const bruger = this.env.BLUESKY_BRUGER!.trim().replace(/^@/, ''), kode = this.env.BLUESKY_APP_ADGANGSKODE!.trim(), hash = await sha256(bruger + '\n' + kode)
    const raa = this.s ? null : await this.db.prepare(`SELECT vaerdi FROM indstillinger WHERE noegle='bluesky_session'`).first<string>('vaerdi')
    let s: Session | null = this.s ?? (raa ? JSON.parse(raa) : null)
    if (s && s.hash !== hash) s = null
    if (s && !forny) return (this.s = s)
    if (s) {
      const r = await this.spoerg(`${s.vaert}/xrpc/com.atproto.server.refreshSession`, { method: 'POST', headers: { Authorization: 'Bearer ' + s.refresh } })
      if (r.status === 200 && r.j.accessJwt) { await this.gem({ ...s, access: r.j.accessJwt, refresh: r.j.refreshJwt }); return this.s! }
    }
    if (!/^[a-z0-9]{4}(-[a-z0-9]{4}){3}$/i.test(kode)) throw new BskyFejl('login', 'Koden ligner ikke en app-adgangskode. Den skal se sådan ud: xxxx-xxxx-xxxx-xxxx. Brug aldrig din almindelige adgangskode.')
    if (s && Date.now() - s.login < 10 * 6e4) throw new BskyFejl('midlertidig', 'Bluesky afviste sessionen. Der logges ind igen om lidt.')
    const r = await this.spoerg(`${this.server}/xrpc/com.atproto.server.createSession`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: bruger, password: kode }) })
    if (r.status !== 200 || !r.j.accessJwt) throw new BskyFejl('login', 'Bluesky afviste login. Tjek brugernavn og app-adgangskode i Cloudflare.')
    const pds = httpsEl(r.j.didDoc?.service?.find((x: any) => x?.id === '#atproto_pds')?.serviceEndpoint)
    await this.gem({ hash, access: r.j.accessJwt, refresh: r.j.refreshJwt, vaert: this.env.BLUESKY_SERVER ? this.server : (pds ?? this.server).replace(/\/$/, ''), konto: r.j.handle ?? bruger, did: r.j.did, login: Date.now() })
    return this.s!
  }
  /** Parallelle kald deler det samme login */
  private session(forny = false) { return (this.i ??= this.nySession(forny).finally(() => { this.i = null })) }

  async get(navn: string, p: Record<string, string | string[] | undefined>): Promise<any> {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries(p)) for (const x of Array.isArray(v) ? v : v === undefined ? [] : [v]) q.append(k, x)
    for (let forsoeg = 0; ; forsoeg++) {
      const s = this.s && !this.i ? this.s : await this.session()
      const { status, j } = await this.spoerg(`${s.vaert}/xrpc/${navn}?${q}`, { headers: { Authorization: 'Bearer ' + s.access } })
      if (status === 200) return j
      if (forsoeg === 0 && (status === 401 || /Expired|InvalidToken|AuthMissing/.test(j.error ?? ''))) { if (this.s?.access === s.access) await this.session(true); continue }
      if (status === 401) throw new BskyFejl('login', 'Bluesky afviste login. Tjek brugernavn og app-adgangskode i Cloudflare.')
      throw new BskyFejl(status === 400 ? 'format' : 'midlertidig', `Bluesky afviste forespørgslen (${status}${j.error ? ', ' + String(j.error).slice(0, 60) : ''}).`)
    }
  }
  private liste(l: unknown): Opslag[] { if (!Array.isArray(l)) throw new BskyFejl('format', 'Bluesky svarede i et nyt format.'); return l.map(laesOpslag).filter((x): x is Opslag => !!x) }
  /** Nyeste først. fuld betyder, at der kan ligge flere længere tilbage */
  async soeg(ord: string, siden: string, til?: string | null): Promise<{ l: Opslag[]; fuld: boolean }> { const { posts } = (await this.get('app.bsky.feed.searchPosts', { q: ord.includes(' ') || ord.includes('-') ? `"${ord.replaceAll('"', '')}"` : ord, sort: 'latest', since: siden, until: til ?? undefined, limit: '25' })); return { l: this.liste(posts), fuld: posts.length >= 25 } }
  async konto(did: string) {
    const j = await this.get('app.bsky.feed.getAuthorFeed', { actor: did, filter: 'posts_no_replies', limit: '20' })
    if (!Array.isArray(j.feed)) throw new BskyFejl('format', 'Bluesky svarede i et nyt format.')
    // Delinger af andres opslag er ikke personens egne ord
    return this.liste(j.feed.filter((x: any) => !x?.reason).map((x: any) => x?.post))
  }
  async opslag(uris: string[]) { return this.liste((await this.get('app.bsky.feed.getPosts', { uris })).posts) }
  async did(navn: string): Promise<string> { return navn.startsWith('did:') ? navn : (await this.get('com.atproto.identity.resolveHandle', { handle: navn })).did }
  async kontonavn() { return (await this.session()).konto }
}
