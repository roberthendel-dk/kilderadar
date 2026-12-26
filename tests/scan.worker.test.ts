import { env } from 'cloudflare:test'
import { beforeEach, describe, expect, it } from 'vitest'
import { migrer } from '../src/worker/skema'
import { koer, regelaendring, ryd, saet, synkroniserKoe } from '../src/worker/scan'
import { gemProfil, hentIntegration, hentProfiler, ignorer, saetFoelg, startScan, testBluesky } from '../src/worker/profiler'
import { hentEt, hentFund, slet } from '../src/worker/fund'
import { gemIntegration } from '../src/worker/profiler'
import { bogfoer, hentForbrug, taelDb } from '../src/worker/taeldb'
import { laesOpslag } from '../src/worker/bluesky'

const db = (env as any).DB as D1Database, E = { BLUESKY_BRUGER: '@test.bsky.social', BLUESKY_APP_ADGANGSKODE: 'abcd-efgh-ijkl-mnop' }
const T0 = Date.parse('2026-12-26T12:00:00Z'), iso = (m = 0) => new Date(T0 + m * 6e4).toISOString()
let n = 0
const post = (text: string, x: any = {}) => { const id = x.id ?? 'p' + ++n; return { uri: `at://did:plc:${x.did ?? 'aaa'}/app.bsky.feed.post/${id}`, author: { did: 'did:plc:' + (x.did ?? 'aaa'), handle: 'a.bsky.social', displayName: 'Anna' }, record: { text, createdAt: x.tid ?? iso(-10), langs: ['da'], ...x.record }, indexedAt: x.tid ?? iso(-10), replyCount: x.svar ?? 0, likeCount: 0, repostCount: 0, quoteCount: 0, ...x.p } }

/** En efterligning af Bluesky, der husker, hvad der bliver spurgt om */
function falsk(o: { soeg?: (q: string, siden: string, til: string | null) => any; opslag?: (u: string[]) => any; feed?: () => any; svar?: (sti: string, nr: number) => Response | null } = {}) {
  const kald: string[] = [], q: string[] = []
  const hent = async (url: string, i?: RequestInit) => {
    const u = new URL(url), sti = u.pathname.split('/').pop()!; kald.push(sti)
    const s = o.svar?.(sti, kald.filter(k => k === sti).length); if (s) return s
    if (sti.endsWith('createSession')) return Response.json({ accessJwt: 'A', refreshJwt: 'R', handle: 'test.bsky.social', did: 'did:plc:mig', didDoc: { service: [{ id: '#atproto_pds', serviceEndpoint: 'https://pds.eksempel' }] } })
    if (sti.endsWith('refreshSession')) return Response.json({ accessJwt: 'A2', refreshJwt: 'R2' })
    if (!(i?.headers as any)?.Authorization) return Response.json({ error: 'AuthMissing' }, { status: 401 })
    if (sti.endsWith('searchPosts')) { q.push(u.searchParams.get('q')!); return Response.json({ posts: o.soeg?.(u.searchParams.get('q')!, u.searchParams.get('since')!, u.searchParams.get('until')) ?? [] }) }
    if (sti.endsWith('getAuthorFeed')) return Response.json({ feed: o.feed?.() ?? [] })
    if (sti.endsWith('resolveHandle')) return Response.json({ did: 'did:plc:politiker' })
    return Response.json({ posts: o.opslag?.(u.searchParams.getAll('uris')) ?? [] })
  }
  return { hent, kald, q }
}
const f = () => ({ laest: 0, skrevet: 0, kald: 0 })
const trin = (h: any, m = 0, manuel = true) => koer(E, db, f(), { nu: T0 + m * 6e4, hent: h.hent, manuel })
const alle = async () => (await hentFund(db, { visning: 'soeg', filter: 'alle', q: 'a' })).fund
const koe = (hvor = '') => db.prepare(`SELECT * FROM scanningskoe WHERE opgave IN('ord','konto') ${hvor} ORDER BY id`).all<any>().then(r => r.results)
/** Kun ét ord i køen, så forløbet er til at følge */
const kunEt = async (ord = 'fensmark') => { await db.prepare(`DELETE FROM scanningskoe WHERE noegle<>?`).bind(ord).run(); await db.prepare(`UPDATE scanningskoe SET naeste=?`).bind(iso(-1)).run() }

beforeEach(async () => {
  await migrer(db); n = 0
  await db.batch(['gennemgange', 'manuelle_kilder', 'overvaagede_konti', 'person_profiler', 'personer', 'noter', 'fund_match', 'fund_person', 'arbejde', 'aktivitet', 'fund', 'indstillinger', 'huskede_id', 'scanningskoe', 'scanningslog', 'kvoteforbrug'].map(t => db.prepare('DELETE FROM ' + t)))
  await saet(db, 'koe_klar', '1').run(); await saet(db, 'scan_plan', 'time').run(); await synkroniserKoe(db)
})

describe('scanning', () => {
  it('søger, vurderer og gemmer kun det, der matcher', async () => {
    await kunEt(); const b = falsk({ soeg: () => [post('Lukning af skolen i Fensmark'), post('Intet med det at gøre'), post('Fensmark: cykel til salg')] })
    expect(await trin(b)).toMatchObject({ nye: 1, tilbage: 0, fejl: null })
    const [x] = await alle(); expect(x).toMatchObject({ platform: 'bluesky', afsenderHandle: '@a.bsky.social', url: 'https://bsky.app/profile/did:plc:aaa/post/p1', status: 'ulaest', manuel: false })
    expect([...new Set(x.match.map(m => m.profil))].sort()).toEqual([1, 5]); expect(x.score).toBeGreaterThan(50)
  })
  it('fordobler aldrig, heller ikke når flere ord finder det samme eller to kørsler overlapper', async () => {
    const p = post('Møde i Fensmark og Glumsø'), b = falsk({ soeg: () => [p] })
    await db.prepare('UPDATE scanningskoe SET naeste=?').bind(iso(-1)).run()
    await Promise.all([trin(b), trin(b), trin(b)]); await trin(b, 30); expect(await alle()).toHaveLength(1)
  })
  it('tager højst tre søgninger pr. trin og hver kun én gang pr. runde', async () => {
    await db.prepare('UPDATE scanningskoe SET naeste=?').bind(iso(-1)).run()
    const b = falsk(), ialt = (await koe()).length; let t = await trin(b); expect(b.q).toHaveLength(3); expect(t.tilbage).toBe(ialt - 3)
    while (t.tilbage) t = await trin(b); expect(b.q).toHaveLength(ialt); expect(new Set(b.q).size).toBe(ialt); expect(b.kald.filter(k => k.endsWith('createSession'))).toHaveLength(1)
    await trin(b, 59); expect(b.q).toHaveLength(ialt); await trin(b, 61); expect(b.q).toHaveLength(ialt + 3)
  })
  it('genoptager en opgave fra en kørsel, der blev afbrudt', async () => {
    await kunEt(); await db.prepare('UPDATE scanningskoe SET laast_til=?').bind(iso(2)).run(); const b = falsk({ soeg: () => [post('Fensmark')] })
    await trin(b, 1); expect(b.q).toHaveLength(0); await trin(b, 3); expect(await alle()).toHaveLength(1)
  })
  it('deler mange opslag over flere trin uden at tabe nogen', async () => {
    await db.prepare(`DELETE FROM scanningskoe WHERE noegle NOT IN('fensmark','glumsø')`).run(); await db.prepare('UPDATE scanningskoe SET naeste=?').bind(iso(-1)).run()
    const l = (ord: string) => [...Array(25)].map((_, i) => post(`${ord} nr ${i}`, { id: ord.slice(0, 1) + i, tid: iso(-2000 + i * 20) })), F = l('Fensmark'), G = l('Glumsø')
    const b = falsk({ soeg: (q, s) => (q === 'fensmark' ? F : G).filter(p => p.record.createdAt >= s) })
    for (let i = 0; i < 5; i++) await trin(b); expect(await db.prepare('SELECT count(*) n FROM fund').first('n')).toBe(50)
  })
  it('spørger kun efter nyt næste gang', async () => {
    await kunEt(); const siden: string[] = [], b = falsk({ soeg: (_q, s) => { siden.push(s); return [post('Fensmark', { tid: iso(-10) })] } })
    await trin(b); await trin(b, 61); expect(siden).toEqual([iso(-3 * 1440), iso(-25)])
  })
})

describe('hvornår der søges', () => {
  const plan = (p: string) => gemIntegration(db, { plan: p }), naeste = async () => (await koe())[0].naeste
  it('kan søge hver dag kl. 6, og Scan nu flytter det ikke', async () => {
    await plan('dag')
    await kunEt(); const b = falsk(); await trin(b, 0, false); expect(await naeste()).toBe('2026-12-27T05:00:00.000Z')
    await trin(b, 16 * 60, false); expect(b.q).toHaveLength(1); await trin(b, 17 * 60, false); expect(b.q).toHaveLength(2); expect(await naeste()).toBe('2026-12-28T05:00:00.000Z')
  })
  it('intet kald til Bluesky, før der trykkes Scan nu. Heller ikke for at opdatere kendte fund', async () => {
    await kunEt(); await trin(falsk({ soeg: () => [post('Fensmark')] })); await plan('aldrig'); const b = falsk()
    for (const m of [120, 1440, 5 * 1440]) for (let i = 0; i < 4; i++) await trin(b, m, false)
    expect(b.kald).toEqual([]); await trin(b, 120); expect(b.kald.filter(k => k.endsWith('getPosts'))).toHaveLength(1)
  })
  it('gør en påbegyndt scanning færdig, hvis browseren lukkes', async () => {
    await plan('aldrig'); await startScan(E, db); const t = (Date.now() - T0) / 6e4 + 1, b = falsk(), ialt = (await koe()).length
    await trin(b, t); for (let i = 0; i < 20; i++) await trin(b, t + 1, false); expect(b.q).toHaveLength(ialt); await trin(b, t + 9999, false); expect(b.q).toHaveLength(ialt)
  })
  it('henter alt siden sidst, også efter en ferie og for ord uden tidligere fund', async () => {
    await kunEt(); const fra: string[] = [], b = falsk({ soeg: (_q, s) => { fra.push(s); return [] } })
    await trin(b); expect(fra[0]).toBe(iso(-3 * 1440)); await kunEt(); await trin(b, 12 * 1440); expect(fra[1] <= iso(0)).toBe(true); await kunEt(); await trin(b, 60 * 1440); expect(fra[2]).toBe(iso(30 * 1440))
  })
  it('søger kun med Scan nu som standard', async () => {
    await db.prepare(`DELETE FROM indstillinger WHERE noegle='scan_plan'`).run(); expect((await hentIntegration(E, db)).plan).toBe('aldrig'); await kunEt(); await plan('aldrig'); const b = falsk()
    await trin(b, 5 * 1440, false); expect(b.q).toHaveLength(0)
    await startScan(E, db); const t = (Date.now() - T0) / 6e4 + 1; await trin(b, t); expect(b.q).toHaveLength(1); await trin(b, t + 1440, false); expect(b.q).toHaveLength(1)
  })
  it('nye ord venter til næste scanning', async () => { await plan('aldrig'); await db.prepare('DELETE FROM scanningskoe').run(); await synkroniserKoe(db); expect((await koe('AND naeste<\'9999\'')).length).toBe(0) })
  it('afviser ukendte valg', async () => { await expect(plan('minut')).rejects.toThrow() })
  it('henter et helt døgns opslag, også når der er mange', async () => {
    await kunEt(); const P = [...Array(140)].map((_, i) => post('Fensmark nr ' + i, { tid: iso(-5 - i * 10) }))
    const b = falsk({ soeg: (_q, s, til) => P.filter(p => p.record.createdAt >= s && (!til || p.record.createdAt < til)).slice(0, 25) })
    let t = await trin(b), n = 1; while (t.tilbage && n < 30) { t = await trin(b); n++ }
    expect(await db.prepare('SELECT count(*) n FROM fund').first('n')).toBe(140); expect(n).toBeLessThan(9)
    const [k] = await koe(); expect(k).toMatchObject({ til: null, top: null, sider: 0, seneste_id: iso(-5), naeste: iso(60) })
  })
  it('giver op på et ord, der rammer alt', async () => {
    await kunEt(); const b = falsk({ soeg: (_q, _s, til) => { const f = til ? Date.parse(til) : T0; return [...Array(25)].map((_, i) => post('Intet', { tid: new Date(f - 1000 * (i + 1)).toISOString() })) } })
    let t = await trin(b), n = 1; while (t.tilbage && n < 60) { t = await trin(b); n++ } expect(n).toBe(21)
  })
})

describe('fejl fra Bluesky', () => {
  it.each([['5xx', () => new Response('x', { status: 502 })], ['ugyldigt svar', () => new Response('<html>')], ['nyt format', () => Response.json({ andet: 1 })]])('%s: prøver igen efter 1 og 5 minutter', async (_n, svar) => {
    await kunEt(); let nede = true; const b = falsk({ soeg: () => [post('Fensmark')], svar: s => (nede && s.endsWith('searchPosts') ? svar() : null) })
    expect((await trin(b)).fejl).toBeTruthy(); expect((await koe())[0].naeste).toBe(iso(1)); await trin(b, 1); expect((await koe())[0].naeste).toBe(iso(6))
    nede = false; await trin(b, 6); expect(await alle()).toHaveLength(1); expect((await koe())[0].forsoeg).toBe(0); expect((await hentIntegration(E, db)).fejl).toBe(null)
  })
  it('429: holder pause, til Bluesky siger til', async () => {
    await kunEt(); const om = Math.floor(Date.now() / 1000) + 600, b = falsk({ svar: s => (s.endsWith('searchPosts') ? new Response('', { status: 429, headers: { 'ratelimit-reset': String(om) } }) : null) })
    await koer(E, db, f(), { hent: b.hent, manuel: true }); await db.prepare('UPDATE scanningskoe SET naeste=?').bind(iso(-1)).run(); await koer(E, db, f(), { hent: b.hent, manuel: true }); expect(b.q).toHaveLength(0); expect(b.kald.filter(k => k.endsWith('searchPosts'))).toHaveLength(1)
  })
  it('fornyer en udløbet session uden nyt login', async () => {
    await kunEt(); const b = falsk({ soeg: () => [post('Fensmark')], svar: (s, nr) => (s.endsWith('searchPosts') && nr === 1 ? Response.json({ error: 'ExpiredToken' }, { status: 400 }) : null) })
    expect((await trin(b)).nye).toBe(1); expect(b.kald.map(k => k.split('.').pop())).toEqual(['createSession', 'searchPosts', 'refreshSession', 'searchPosts'])
  })
  it('forkert login: siger det og prøver først igen om en halv time', async () => {
    await kunEt(); const b = falsk({ svar: s => (s.endsWith('createSession') ? Response.json({ error: 'AuthenticationRequired' }, { status: 401 }) : null) })
    expect((await trin(b)).fejl).toMatch(/afviste login/); await trin(b, 20); expect(b.kald).toHaveLength(1)
    await db.prepare('UPDATE scanningskoe SET naeste=?').bind(iso(-1)).run(); await trin(b, 31); expect(b.kald).toHaveLength(2)
  })
  it('sender aldrig en almindelig adgangskode', async () => {
    const b = falsk(); await expect(testBluesky({ ...E, BLUESKY_APP_ADGANGSKODE: 'MitRigtigeKodeord1' }, db, f(), b.hent)).rejects.toThrow(/app-adgangskode/); expect(b.kald).toHaveLength(0)
  })
  it('testen melder kontoen', async () => expect(await testBluesky(E, db, f(), falsk({ soeg: () => [post('x')] }).hent)).toEqual({ konto: 'test.bsky.social', antal: 1 }))
  it('gør intet, når den ikke er sat op eller er på pause', async () => {
    const b = falsk(); await db.prepare('UPDATE scanningskoe SET naeste=?').bind(iso(-1)).run()
    await koer({}, db, f(), { hent: b.hent, manuel: true }); await saet(db, 'bluesky_pause', '1').run(); await trin(b); await expect(startScan(E, db)).rejects.toThrow(/pause/); expect(b.kald).toHaveLength(0)
  })
})

describe('kvote', () => {
  it('stopper ved 95 % og starter igen næste døgn', async () => {
    await kunEt(); const b = falsk(), d = new Date().toISOString().slice(0, 10); await db.prepare(`INSERT INTO kvoteforbrug VALUES(?,'skrevet',95000)`).bind(d).run()
    expect((await trin(b)).fejl).toMatch(/forbrug/); expect(b.kald).toHaveLength(0); await db.prepare(`UPDATE kvoteforbrug SET dag='2020-01-01'`).run(); await trin(b); expect(b.q).toHaveLength(1)
  })
  it('tæller rækker og lægger sammen', async () => {
    const t = taelDb(db); await t.db.prepare('SELECT * FROM platforme').all(); await t.db.batch([t.db.prepare(`INSERT INTO indstillinger VALUES('x','1')`)])
    expect(t.f.laest).toBeGreaterThan(5); expect(t.f.skrevet).toBeGreaterThan(0); expect(await t.db.prepare('SELECT 7 n').first('n')).toBe(7); expect(await t.db.prepare('SELECT 1 WHERE 0').first()).toBe(null)
    await bogfoer(db, t.f); await bogfoer(db, t.f); expect(await hentForbrug(db)).toMatchObject({ laest: t.f.laest * 2, worker: 2 })
  })
  it('scan nu har fem minutters pause', async () => { expect((await startScan(E, db)).antal).toBe((await koe()).length); await expect(startScan(E, db)).rejects.toThrow(/lige scannet/) })
})

describe('opdatering og oprydning', () => {
  const et = async () => { await kunEt(); const p = post('Lukning i Fensmark'); await trin(falsk({ soeg: () => [p] })); return { p, id: (await alle())[0].id } }
  it('opdaterer reaktioner og score', async () => {
    const { p, id } = await et(), foer = (await hentEt(db, id)).fund.score!; await trin(falsk({ opslag: () => [{ ...p, replyCount: 40, likeCount: 90 }] }), 90, false)
    const x = (await hentEt(db, id)).fund; expect([x.svar, x.reaktioner]).toEqual([40, 90]); expect(x.score!).toBeGreaterThan(foer)
  })
  it('tømmer først et slettet opslag, når det er væk to gange, og beholder noten', async () => {
    const { id } = await et(); await db.prepare(`INSERT INTO noter(fund_id,tekst,soegetekst,oprettet,aendret) VALUES(?,'min','min','x','x')`).bind(id).run(); const b = falsk()
    await trin(b, 90, false); expect((await hentEt(db, id)).fund.tekst).toBeTruthy(); await trin(b, 180, false)
    const x = await hentEt(db, id); expect(x.fund).toMatchObject({ tekst: null, afsenderNavn: null, afsenderHandle: null, score: null }); expect(x.fund.slettet).toBeTruthy(); expect(x.noter).toHaveLength(1)
  })
  it('rører ikke noget, når Bluesky er nede', async () => {
    const { id } = await et(), b = falsk({ svar: s => (s.endsWith('getPosts') ? new Response('', { status: 503 }) : null) }); await trin(b, 90, false); await trin(b, 180, false); expect((await hentEt(db, id)).fund.tekst).toBeTruthy()
  })
  it('et slettet fund kommer ikke igen', async () => { const { p, id } = await et(); await slet(db, [id]); await kunEt(); await trin(falsk({ soeg: () => [p] })); expect(await alle()).toHaveLength(0) })
  it('rydder kun det op, som ingen har rørt', async () => {
    const g = (d: number) => iso(-d * 1440), ind = (id: number, status: string, dage: number, manuel = 0, x = '') => db.batch([db.prepare(`INSERT INTO fund(id,platform_id,ekstern_id,url,registreret,manuel) VALUES(?1,'bluesky',?1,'u',?2,?3)`).bind(id, g(dage), manuel), db.prepare(`INSERT INTO arbejde(fund_id,status,aendret,gemt) VALUES(?,?,?,?)`).bind(id, status, g(dage), x === 'gemt' ? 1 : 0), ...(x === 'note' ? [db.prepare(`INSERT INTO noter(fund_id,tekst,soegetekst,oprettet,aendret) VALUES(?,'a','a','x','x')`).bind(id)] : [])])
    await ind(1, 'irrelevant', 31); await ind(2, 'irrelevant', 29); await ind(3, 'ulaest', 91); await ind(4, 'laest', 89); await ind(5, 'laest', 400, 1); await ind(6, 'laest', 400, 0, 'gemt'); await ind(7, 'irrelevant', 400, 0, 'note'); await ind(8, 'artikelide', 400); await ind(9, 'arkiveret', 400)
    await ryd(db, T0); expect((await db.prepare('SELECT id FROM fund ORDER BY id').all<any>()).results.map(x => x.id)).toEqual([2, 4, 5, 6, 7, 8, 9])
  })
})

describe('regler, der ændres', () => {
  it('ny profil giver nye søgninger og vurderer gamle fund på ny', async () => {
    await kunEt(); await trin(falsk({ soeg: () => [post('Bålhytten i Fensmark brændte')] })); const foer = (await hentProfiler(db)).length
    const id = await gemProfil(db, null, { navn: 'Bål', farve: '#112233', aktiv: true, erSted: false, stederFra: [], sprog: 'da', ord: [{ ord: 'bålhytte', match: 'starter_med', rolle: 'mindst_et' }] })
    expect((await koe(`AND noegle='bålhytte'`))).toHaveLength(1); for (let i = 0; i < 2; i++) await koer(E, db, f(), { hent: falsk().hent }) // først oprydning, så omregning
    expect((await alle())[0].match.map(m => m.profil)).toContain(id)
    await db.prepare('DELETE FROM soegeprofiler WHERE id=?').bind(id).run(); await regelaendring(db); expect(await koe(`AND noegle='bålhytte'`)).toHaveLength(0); expect((await hentProfiler(db)).length).toBe(foer)
  })
  it('afviser ugyldige profiler', async () => {
    const p = { navn: 'A', farve: '#112233', aktiv: true, erSted: false, stederFra: [], sprog: 'da' as const, ord: [] }
    await expect(gemProfil(db, null, p)).rejects.toThrow(/mindst ét ord/i); await expect(gemProfil(db, null, { ...p, ord: [{ ord: '!!', match: 'helt_ord', rolle: 'mindst_et' }] })).rejects.toThrow(/kan ikke bruges/)
    const [n] = await hentProfiler(db); await expect(gemProfil(db, n.id, { ...n, erSted: false })).rejects.toThrow(/bruges som område/)
  })
  it('ignorerede afsendere giver ingen fund', async () => {
    await kunEt(); await trin(falsk({ soeg: () => [post('Fensmark 1')] })); await ignorer(db, (await alle())[0].id); await kunEt(); await trin(falsk({ soeg: () => [post('Fensmark 2'), post('Fensmark 3', { did: 'bbb' })] })); expect((await alle()).map(x => x.tekst).sort()).toEqual(['Fensmark 1', 'Fensmark 3'])
  })
  it('følger en politikers profil: alt eller kun det, der passer', async () => {
    await db.batch([db.prepare(`INSERT INTO personer(id,navn) VALUES(1,'Test Testesen')`), db.prepare(`INSERT INTO person_profiler(id,person_id,platform_id,url) VALUES(1,1,'bluesky','https://bsky.app/profile/test.dk')`)])
    const feed = () => [{ post: post('Godmorgen', { did: 'politiker' }) }, { post: post('Møde i Fensmark', { did: 'politiker' }) }, { reason: {}, post: post('Fensmark delt', { did: 'ccc' }) }], b = falsk({ feed })
    await saetFoelg(E, db, f(), 1, { 'https://bsky.app/profile/test.dk': 'match' }, b.hent); await synkroniserKoe(db); await kunEt('did:plc:politiker'); await trin(b); expect((await alle()).map(x => [x.tekst, x.personer[0]?.navn])).toEqual([['Møde i Fensmark', 'Test Testesen']])
    n = 0; await saetFoelg(E, db, f(), 1, { 'https://bsky.app/profile/test.dk': 'alt' }, b.hent); await kunEt('did:plc:politiker'); await trin(b, 1); expect(await db.prepare('SELECT count(*) n FROM fund').first('n')).toBeGreaterThan(1)
    await saetFoelg(E, db, f(), 1, { 'https://bsky.app/profile/test.dk': 'nej' }, b.hent); await synkroniserKoe(db); expect(await koe(`AND opgave='konto'`)).toHaveLength(0)
  })
})

it('læser et opslag sikkert', () => {
  expect(laesOpslag(post('x', { p: { uri: 'at://ond/../x' } }))).toBe(null)
  expect(laesOpslag(post('x', { tid: '2099-01-01T00:00:00Z', p: { indexedAt: iso() } }))!.tid).toBe(iso())
  const o = laesOpslag(post('x', { record: { reply: { root: { uri: 'at://did:plc:rod/app.bsky.feed.post/1' } } }, p: { embed: { external: { uri: 'javascript:alert(1)', title: 'T', thumb: 'http://a/b' } } } }))!
  expect(o).toMatchObject({ traadUrl: 'https://bsky.app/profile/did:plc:rod/post/1', linkUrl: null, linkTitel: 'T', billede: null })
  expect(laesOpslag(post('x', { p: { labels: [{ val: 'porn' }], embed: { images: [{ thumb: 'https://a/b' }] } } }))!.billede).toBe(null)
})
