import { Brugerfejl } from '../faelles/typer'
import { erLoggetInd, facit, login, logUd, type Env } from './login'
import * as F from './fund'
import * as K from './kilder'
import * as P from './profiler'
import * as S from './sager'
import * as B from './kopi'
import { koer, omregnTrin, regelaendring } from './scan'
import { sikrSkema } from './skema'
import { bogfoer, taelDb, type Forbrug } from './taeldb'
import { erSatOp } from './bluesky'

const HOVEDER = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' }
const svar = (d: unknown, status = 200, ekstra: Record<string, string> = {}) => Response.json(d, { status, headers: { ...HOVEDER, ...ekstra } })

async function krop(r: Request): Promise<any> {
  const t = await r.text()
  if (t.length > 200_000) throw new Brugerfejl('Der er for meget indhold.', 'for_stort', 413)
  try { const j = JSON.parse(t || '{}'); if (j && typeof j === 'object') return j } catch {}
  throw new Brugerfejl('Forespørgslen kunne ikke læses.')
}

async function rute(r: Request, env: Env, f: Forbrug): Promise<Response> {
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
  if (er('GET', 'overblik')) return svar(await F.hentOverblik(db, erSatOp(env)))
  if (er('GET', 'fund')) return svar(await F.hentFund(db, F.laesSpoergsmaal(u.searchParams)))
  if (er('POST', 'fund')) return svar({ id: await F.tilfoej(db, await krop(r)) }, 201)
  if (er('PATCH', 'fund')) { const b = await krop(r); return svar(await F.aendr(db, b.ider, b.aendring ?? {})) }
  if (er('DELETE', 'fund')) { await F.slet(db, (await krop(r)).ider); return svar({ ok: true }) }
  if (er('POST', 'fund', 'gendan')) { await F.gendan(db, (await krop(r)).foer); return svar({ ok: true }) }
  if (er('POST', 'fund', 'laest')) return svar(await F.alleLaest(db, F.laesSpoergsmaal(u.searchParams)))
  if (er('GET', 'fund', '#')) return svar(await F.hentEt(db, +sti[1]))
  if (er('PUT', 'tags', '#')) return svar(await F.saetTags(db, +sti[1], (await krop(r)).tags))
  if (er('POST', 'noter')) { const b = await krop(r); return svar(await F.nyNote(db, b, b.tekst), 201) }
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
  if (er('POST', 'personer')) {
    const l = (await krop(r)).personer, ider = await K.nyePersoner(db, l)
    for (const [i, id] of ider.entries()) if (l[i].foelg) await P.saetFoelg(env, db, f, id, l[i].foelg)
    await regelaendring(db); return svar(ider, 201)
  }
  if (er('PUT', 'personer', '#')) { const b = await krop(r); await K.retPerson(db, +sti[1], b); if (b.foelg) await P.saetFoelg(env, db, f, +sti[1], b.foelg); await regelaendring(db); return svar({ ok: true }) }
  if (er('DELETE', 'personer', '#')) { await K.sletPerson(db, +sti[1]); await regelaendring(db); return svar({ ok: true }) }
  if (er('GET', 'profiler')) return svar(await P.hentProfiler(db))
  if (er('POST', 'profiler')) return svar({ id: await P.gemProfil(db, null, await krop(r)) }, 201)
  if (er('PUT', 'profiler', '#')) { await P.gemProfil(db, +sti[1], await krop(r)); return svar({ ok: true }) }
  if (er('DELETE', 'profiler', '#')) { await P.sletProfil(db, +sti[1]); return svar({ ok: true }) }
  if (er('GET', 'proeve')) return svar(await P.hentProeve(db))
  if (er('GET', 'relevans')) return svar(await P.hentRelevans(db))
  if (er('PUT', 'relevans')) return svar(await P.gemRelevans(db, await krop(r)))
  if (er('POST', 'omregn')) return svar({ tilbage: await omregnTrin(db) })
  if (er('GET', 'integration')) return svar(await P.hentIntegration(env, db))
  if (er('PUT', 'integration')) { await P.gemIntegration(db, await krop(r)); return svar({ ok: true }) }
  if (er('POST', 'integration', 'test')) return svar(await P.testBluesky(env, db, f))
  if (er('POST', 'scan')) return svar(await P.startScan(env, db))
  if (er('POST', 'scan', 'trin')) return svar(await koer(env, db, f, { manuel: true }))
  if (er('POST', 'ignorer', '#')) { await P.ignorer(db, +sti[1]); return svar({ ok: true }) }
  if (er('DELETE', 'ignorer', '#')) { await P.fjernIgnorer(db, +sti[1]); return svar({ ok: true }) }
  if (er('GET', 'sager')) return svar(await S.hentSager(db))
  if (er('POST', 'sager')) return svar({ id: await S.nySag(db, await krop(r)) }, 201)
  if (er('GET', 'sager', '#')) return svar(await S.hentSag(db, +sti[1]))
  if (er('PUT', 'sager', '#')) { await S.retSag(db, +sti[1], await krop(r)); return svar({ ok: true }) }
  if (er('DELETE', 'sager', '#')) { await S.sletSag(db, +sti[1]); return svar({ ok: true }) }
  if (er('POST', 'sagfund', '#')) { const b = await krop(r); await S.laegISag(db, +sti[1], b.ider, b.forslag); return svar({ ok: true }) }
  if (er('DELETE', 'sagfund', '#')) { await S.tagUdAfSag(db, +sti[1], (await krop(r)).ider); return svar({ ok: true }) }
  if (er('PUT', 'forslag', '#')) { await S.saetForslag(db, +sti[1], (await krop(r)).tilstand); return svar({ ok: true }) }
  if (er('PUT', 'graenser')) { await S.gemGraenser(db, await krop(r)); return svar({ ok: true }) }
  if (er('POST', 'moenstre')) { await S.koerMoenstre(db); return svar({ ok: true }) }
  if (er('POST', 'kontakter')) { const b = await krop(r); return svar(await S.nyKontakt(db, b, b), 201) }
  if (er('PUT', 'kontakter', '#')) return svar(await S.retKontakt(db, +sti[1], await krop(r)))
  if (er('DELETE', 'kontakter', '#')) { await S.sletKontakt(db, +sti[1]); return svar({ ok: true }) }
  if (er('GET', 'statistik')) return svar(await S.hentStatistik(db, Number(u.searchParams.get('dage'))))
  const raa = (t: string) => new Response(t, { headers: { ...HOVEDER, 'Content-Type': 'application/json; charset=utf-8' } })
  if (er('GET', 'kopi')) return raa(await B.hentKopi(db))
  if (er('POST', 'kopi', 'taget')) { await B.kopiTaget(db); return svar({ ok: true }) }
  if (er('POST', 'kopi', 'flet') || er('POST', 'kopi', 'erstat')) {
    const t = await r.text(); if (t.length > 20_000_000) throw new Brugerfejl('Kopien er for stor.', 'for_stort', 413)
    return svar(await B.gendan(db, sti[1], t))
  }
  if (er('GET', 'eksport')) return raa(await B.hentEksport(db, u.searchParams.get('alt') === '1'))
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
  async fetch(r, env, ctx) {
    const t = taelDb(env.DB)
    try { return await rute(r, { ...env, DB: t.db }, t.f) } catch (e) {
      if (e instanceof Brugerfejl) return svar({ fejl: e.message, kode: e.kode, data: e.data }, e.http)
      const x = String(e)
      if (/daily|limit exceeded|quota/i.test(x)) return svar({ fejl: 'Dagens gratis databaseforbrug er brugt op. Det åbner igen i nat kl. 1 (kl. 2 om sommeren).', kode: 'kvote' }, 503)
      console.error('Uventet fejl', new URL(r.url).pathname, e instanceof Error ? e.message : x)
      return svar({ fejl: 'Noget gik galt på serveren. Prøv igen om lidt.', kode: 'server' }, 500)
    } finally { if (t.f.laest) ctx.waitUntil(bogfoer(env.DB, t.f).catch(() => {})) }
  },
  async scheduled(_c, env) {
    // Uden adgangsnøgle er appen ikke taget i brug, og så skal der heller ikke ske noget
    if (!facit(env)) return
    const t = taelDb(env.DB)
    try { await sikrSkema(t.db); await koer(env, t.db, t.f) } catch (e) { console.error('Scanning fejlede', e instanceof Error ? e.message : String(e)) }
    finally { await bogfoer(env.DB, t.f).catch(() => {}) }
  },
} satisfies ExportedHandler<Env>
