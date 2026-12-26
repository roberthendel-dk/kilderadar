import { Brugerfejl } from '../faelles/typer'
import { erLoggetInd, facit, login, logUd, type Env } from './login'
import * as F from './fund'
import * as K from './kilder'
import { sikrSkema } from './skema'

const HOVEDER = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' }
const svar = (d: unknown, status = 200, ekstra: Record<string, string> = {}) => Response.json(d, { status, headers: { ...HOVEDER, ...ekstra } })

async function krop(r: Request): Promise<any> {
  const t = await r.text()
  if (t.length > 200_000) throw new Brugerfejl('Der er for meget indhold.', 'for_stort', 413)
  try { const j = JSON.parse(t || '{}'); if (j && typeof j === 'object') return j } catch {}
  throw new Brugerfejl('Forespørgslen kunne ikke læses.')
}

async function rute(r: Request, env: Env): Promise<Response> {
  const u = new URL(r.url), sti = u.pathname.slice(5).split('/'), m = r.method, db = env.DB
  const er = (metode: string, a: string, b?: string) => m === metode && sti[0] === a && (b === undefined ? sti.length === 1 : b === '#' ? sti.length === 2 && /^\d{1,15}$/.test(sti[1]) : sti.length === 2 && sti[1] === b)
  // Ændringer skal komme fra appen selv
  if (m !== 'GET' && (r.headers.get('X-Kilderadar') !== '1' || (r.headers.get('Origin') ?? u.origin) !== u.origin)) throw new Brugerfejl('Forespørgslen kom ikke fra Kilderadar.', 'afvist', 403)

  if (er('GET', 'session')) {
    if (!facit(env)) return svar({ tilstand: 'ikke_sat_op' })
    await sikrSkema(db)
    return svar({ tilstand: (await erLoggetInd(r, env)) ? 'inde' : 'ude' })
  }
  if (facit(env)) await sikrSkema(db)
  if (er('POST', 'login')) return svar({ ok: true }, 200, { 'Set-Cookie': await login(r, env, (await krop(r)).noegle) })
  if (!(await erLoggetInd(r, env))) throw new Brugerfejl('Du er logget ud. Log ind igen.', 'ude', 401)

  if (er('POST', 'logud')) return svar({ ok: true }, 200, { 'Set-Cookie': await logUd(r, env, !!(await krop(r)).alle) })
  if (er('POST', 'besoeg')) { await F.besoeg(db); return svar({ ok: true }) }
  if (er('GET', 'overblik')) return svar(await F.hentOverblik(db))
  if (er('GET', 'fund')) return svar(await F.hentFund(db, F.laesSpoergsmaal(u.searchParams)))
  if (er('POST', 'fund')) return svar({ id: await F.tilfoej(db, await krop(r)) }, 201)
  if (er('PATCH', 'fund')) { const b = await krop(r); return svar(await F.aendr(db, b.ider, b.aendring ?? {})) }
  if (er('POST', 'fund', 'gendan')) { await F.gendan(db, (await krop(r)).foer); return svar({ ok: true }) }
  if (er('POST', 'fund', 'laest')) return svar(await F.alleLaest(db, F.laesSpoergsmaal(u.searchParams)))
  if (er('GET', 'fund', '#')) return svar(await F.hentEt(db, +sti[1]))
  if (er('PUT', 'tags', '#')) return svar(await F.saetTags(db, +sti[1], (await krop(r)).tags))
  if (er('POST', 'noter')) { const b = await krop(r); return svar(await F.nyNote(db, Number(b.fund) || 0, b.tekst), 201) }
  if (er('PUT', 'noter', '#')) return svar(await F.retNote(db, +sti[1], (await krop(r)).tekst))
  if (er('DELETE', 'noter', '#')) { await F.sletNote(db, +sti[1]); return svar({ ok: true }) }
  if (er('GET', 'kilder')) return svar(await K.hentKilder(db))
  if (er('POST', 'kilder')) return svar(await K.nyeKilder(db, (await krop(r)).kilder), 201)
  if (er('PUT', 'kilder', '#')) { await K.retKilde(db, +sti[1], await krop(r)); return svar({ ok: true }) }
  if (er('DELETE', 'kilder', '#')) { await K.sletKilde(db, +sti[1]); return svar({ ok: true }) }
  if (er('POST', 'gennemgang', '#')) return svar(await K.gennemgaa(db, +sti[1], (await krop(r)).resultat), 201)
  if (er('DELETE', 'gennemgang', '#')) { await K.fortrydGennemgang(db, +sti[1], (await krop(r)).foer); return svar({ ok: true }) }
  if (er('POST', 'platforme')) return svar({ id: await K.nyPlatform(db, await krop(r)) }, 201)
  if (sti[0] === 'platforme' && sti.length === 2 && /^[a-z0-9]{1,20}$/.test(sti[1])) {
    if (m === 'PUT') { await K.retPlatform(db, sti[1], await krop(r)); return svar({ ok: true }) }
    if (m === 'DELETE') { await K.sletPlatform(db, sti[1]); return svar({ ok: true }) }
  }
  if (er('GET', 'personer')) return svar(await K.hentPersoner(db))
  if (er('POST', 'personer')) return svar(await K.nyePersoner(db, (await krop(r)).personer), 201)
  if (er('PUT', 'personer', '#')) { await K.retPerson(db, +sti[1], await krop(r)); return svar({ ok: true }) }
  if (er('DELETE', 'personer', '#')) { await K.sletPerson(db, +sti[1]); return svar({ ok: true }) }
  if (er('GET', 'indstillinger')) return svar({ navn: (await db.prepare(`SELECT vaerdi FROM indstillinger WHERE noegle='navn'`).first<string>('vaerdi')) ?? 'Robert' })
  if (er('PUT', 'indstillinger')) {
    const n = String((await krop(r)).navn ?? '').trim().slice(0, 60)
    if (!n) throw new Brugerfejl('Skriv et navn.')
    await db.prepare(`INSERT INTO indstillinger VALUES('navn',?) ON CONFLICT DO UPDATE SET vaerdi=excluded.vaerdi`).bind(n).run()
    return svar({ navn: n })
  }
  throw new Brugerfejl('Adressen findes ikke.', 'findes_ikke', 404)
}

export default {
  async fetch(r, env) {
    try { return await rute(r, env) } catch (e) {
      if (e instanceof Brugerfejl) return svar({ fejl: e.message, kode: e.kode, data: e.data }, e.http)
      const t = String(e)
      if (/daily|limit exceeded|quota/i.test(t)) return svar({ fejl: 'Dagens gratis databaseforbrug er brugt op. Det åbner igen i nat kl. 1 (kl. 2 om sommeren).', kode: 'kvote' }, 503)
      console.error('Uventet fejl', new URL(r.url).pathname, e instanceof Error ? e.message : t)
      return svar({ fejl: 'Noget gik galt på serveren. Prøv igen om lidt.', kode: 'server' }, 500)
    }
  },
} satisfies ExportedHandler<Env>
