import { env, SELF } from 'cloudflare:test'
import { beforeEach, describe, expect, it } from 'vitest'
import { MIGRERINGER, migrer } from '../src/worker/skema'
import { besoeg, hentFund } from '../src/worker/fund'
import { passer, sorter } from '../src/faelles/filter'
import { lavDemo, DEMOPROFILER } from '../src/web/lager/demodata'
import { normaliser } from '../src/faelles/tekst'
import type { Filter, Visning } from '../src/faelles/typer'

const U = 'https://kr.test', db = (env as any).DB as D1Database
let cookie = ''
const kald = async (m: string, sti: string, data?: unknown, h: Record<string, string> = {}) => {
  const r = await SELF.fetch(U + '/api/' + sti, { method: m, headers: { Cookie: cookie, ...(m === 'GET' ? {} : { 'X-Kilderadar': '1', Origin: U }), ...h }, body: m === 'GET' ? undefined : JSON.stringify(data ?? {}) })
  return { s: r.status, j: (await r.json()) as any, r }
}
const ind = async () => { const { r } = await kald('POST', 'login', { noegle: 'kr-testnoegle' }); cookie = r.headers.get('Set-Cookie')!.split(';')[0] }

beforeEach(async () => {
  cookie = ''; await migrer(db)
  await db.batch(['sessioner', 'loginforsoeg', 'noter', 'fund_tags', 'tags', 'fund_match', 'arbejde', 'fund', 'soegeprofiler', 'indstillinger'].map(t => db.prepare('DELETE FROM ' + t)))
})

describe('skema', () => {
  it('kan køres flere gange og samtidig', async () => {
    await Promise.all([migrer(db), migrer(db), migrer(db)])
    expect(await db.prepare('SELECT count(*) n FROM skemaversion').first('n')).toBe(MIGRERINGER.length)
    expect(await db.prepare('SELECT count(*) n FROM platforme').first('n')).toBe(9)
  })
})

describe('adgang', () => {
  it('kræver login til alt undtagen session og login', async () => {
    for (const [m, s] of [['GET', 'fund'], ['GET', 'fund/1'], ['GET', 'overblik'], ['GET', 'indstillinger'], ['PATCH', 'fund'], ['POST', 'fund'], ['POST', 'noter'], ['PUT', 'tags/1'], ['DELETE', 'noter/1'], ['POST', 'logud'], ['GET', 'findesikke']]) expect((await kald(m, s)).s, `${m} ${s}`).toBe(401)
    expect((await kald('GET', 'session')).j).toEqual({ tilstand: 'ude' })
  })
  it('logger ind med sikker cookie og ud igen', async () => {
    const { r } = await kald('POST', 'login', { noegle: ' kr-testnoegle ' }), c = r.headers.get('Set-Cookie')!
    for (const d of ['__Host-kr=', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) expect(c).toContain(d)
    cookie = c.split(';')[0]
    expect((await kald('GET', 'session')).j.tilstand).toBe('inde')
    // Databasen må ikke kende selve sessionen
    expect(await db.prepare('SELECT token_hash FROM sessioner').first('token_hash')).not.toBe(cookie.split('=')[1])
    await kald('POST', 'logud', { alle: true })
    expect((await kald('GET', 'session')).j.tilstand).toBe('ude')
  })
  it('afviser en udløbet session', async () => {
    await ind(); await db.prepare(`UPDATE sessioner SET udloeber='2020-01-01T00:00:00.000Z'`).run()
    expect((await kald('GET', 'fund')).s).toBe(401)
  })
  it('holder pause efter fem forkerte forsøg, også for den rigtige nøgle', async () => {
    for (let i = 0; i < 5; i++) expect((await kald('POST', 'login', { noegle: 'forkert' })).s).toBe(401)
    expect((await kald('POST', 'login', { noegle: 'kr-testnoegle' })).s).toBe(429)
    await db.prepare(`UPDATE loginforsoeg SET nulstilles='2020-01-01T00:00:00.000Z'`).run()
    expect((await kald('POST', 'login', { noegle: 'kr-testnoegle' })).s).toBe(200)
  })
  it('afviser ændringer fra andre sider', async () => {
    await ind()
    expect((await kald('POST', 'fund', { url: 'https://a.dk/1' }, { Origin: 'https://ond.dk' })).s).toBe(403)
    expect((await kald('POST', 'fund', { url: 'https://a.dk/1' }, { 'X-Kilderadar': '' })).s).toBe(403)
  })
})

describe('fund', () => {
  beforeEach(ind)
  const ny = async (n = 1, x = {}) => (await kald('POST', 'fund', { url: 'https://facebook.com/groups/1/posts/' + n, tekst: 'Skæv dør i Næstved ' + n, ...x })).j.id as number
  it('gemmer, genkender dubletter og viser fundet', async () => {
    const id = await ny()
    const d = await kald('POST', 'fund', { url: 'http://m.facebook.com/groups/1/posts/1/?fbclid=x' })
    expect([d.s, d.j.data.id]).toEqual([409, id])
    const { fund } = (await kald('GET', 'fund/' + id)).j
    expect(fund).toMatchObject({ platform: 'facebook', manuel: true, status: 'laest', gemt: false, score: null, tags: [], match: [] })
  })
  it('afviser farlige og forkerte input', async () => {
    const id = await ny()
    for (const [m, s, b] of [['POST', 'fund', { url: 'javascript:alert(1)' }], ['PATCH', 'fund', { ider: [id], aendring: { status: 'x' } }], ['PATCH', 'fund', { ider: ["1' OR 1"], aendring: { gemt: true } }], ['PATCH', 'fund', { ider: [id], aendring: { opfoelgning: 'i morgen' } }], ['PATCH', 'fund', { ider: [], aendring: { gemt: true } }], ['POST', 'noter', { fund: id, tekst: '  ' }]] as const) expect((await kald(m, s, b)).s, JSON.stringify(b)).toBe(400)
    expect((await kald('POST', 'noter', { fund: 9999, tekst: 'x' })).s).toBe(404)
    expect((await kald('GET', "fund?visning=x'")).s).toBe(400)
    expect((await kald('GET', 'fund?filter=p:%27')).s).toBe(400)
  })
  it('ændrer flere og fortryder', async () => {
    const i = [await ny(1), await ny(2), await ny(3)]
    await kald('PATCH', 'fund', { ider: [i[0]], aendring: { gemt: true, opfoelgning: '2027-01-02', status: 'opfoelgning' } })
    const foer = (await kald('PATCH', 'fund', { ider: i, aendring: { status: 'irrelevant', opfoelgning: null } })).j
    expect((await kald('GET', 'fund')).j.fund).toHaveLength(0)
    expect((await kald('GET', 'fund?visning=arkiv')).j.fund).toHaveLength(3)
    expect((await kald('POST', 'fund/gendan', { foer })).s).toBe(200)
    expect((await kald('GET', 'fund/' + i[0])).j.fund).toMatchObject({ status: 'opfoelgning', gemt: true, opfoelgning: '2027-01-02' })
    expect((await kald('GET', 'fund/' + i[1])).j.fund).toMatchObject({ status: 'laest', gemt: false })
  })
  it('gemmer, retter, søger i og sletter noter', async () => {
    const id = await ny(), n = (await kald('POST', 'noter', { fund: id, tekst: 'Ring til Åse <script>' })).j
    expect((await kald('GET', 'fund?visning=soeg&q=aase')).j.fund).toHaveLength(1)
    expect((await kald('PUT', 'noter/' + n.id, { tekst: 'Ny tekst' })).j.tekst).toBe('Ny tekst')
    expect((await kald('GET', 'fund?visning=soeg&q=aase')).j.fund).toHaveLength(0)
    await kald('DELETE', 'noter/' + n.id)
    expect((await kald('GET', 'fund/' + id)).j.noter).toEqual([])
  })
  it('søger på tværs af skrivemåder, og jokertegn er almindelige tegn', async () => {
    await ny(1); await ny(2, { tekst: '100% sikkert' })
    const q = async (s: string) => (await kald('GET', 'fund?visning=soeg&q=' + encodeURIComponent(s))).j.fund.length
    expect([await q('naestved'), await q('DØR skæv'), await q('100%'), await q('%'), await q('_'), await q('')]).toEqual([1, 1, 1, 1, 0, 0])
  })
  it('styrer emneord uden dubletter', async () => {
    const id = await ny()
    expect((await kald('PUT', 'tags/' + id, { tags: ['Miljø', ' trafik ', 'miljø'] })).j.sort()).toEqual(['Miljø', 'trafik'])
    expect((await kald('PUT', 'tags/' + id, { tags: [] })).j).toEqual([])
    expect(await db.prepare('SELECT count(*) n FROM tags').first('n')).toBe(0)
  })
  it('bevarer noter, når opslaget tømmes', async () => {
    const id = await ny(); await kald('POST', 'noter', { fund: id, tekst: 'min' })
    await db.prepare(`UPDATE fund SET tekst=NULL,slettet_hos_kilden='2026-12-26T00:00:00.000Z' WHERE id=?`).bind(id).run()
    expect((await kald('GET', 'fund/' + id)).j.noter).toHaveLength(1)
  })
  it('bladrer uden huller eller gentagelser, selv når tidspunktet er ens', async () => {
    const r = [...Array(75)].map((_, i) => [i + 1, new Date(Date.UTC(2026, 11, 1, 0, Math.floor(i / 10))).toISOString()] as const)
    for (let i = 0; i < 75; i += 25) await db.batch(r.slice(i, i + 25).flatMap(([id, t]) => [db.prepare(`INSERT INTO fund(id,platform_id,ekstern_id,url,registreret) VALUES(?1,'bluesky',?1,'https://a.dk',?2)`).bind(id, t), db.prepare(`INSERT INTO arbejde(fund_id,aendret) VALUES(?,'x')`).bind(id)]))
    const set: number[] = []; let fra = ''
    do { const { j } = await kald('GET', 'fund?fra=' + encodeURIComponent(fra)); set.push(...j.fund.map((f: any) => f.id)); fra = j.naeste ?? '' } while (fra)
    expect(set).toEqual(r.map(x => x[0]).reverse())
    expect((await kald('POST', 'fund/laest')).j).toHaveLength(75)
    expect((await kald('GET', 'fund?filter=ulaeste')).j.fund).toHaveLength(0)
  })
  it('regner "nye" fra det forrige besøg', async () => {
    const t = (m: number) => new Date(Date.UTC(2026, 11, 26, 8, m)), v = () => db.prepare(`SELECT vaerdi FROM indstillinger WHERE noegle='forrige_besoeg'`).first('vaerdi')
    await besoeg(db, t(0)); await besoeg(db, t(20)); expect(await v()).toBe(null)
    await besoeg(db, t(59)); expect(await v()).toBe(t(20).toISOString())
    await besoeg(db, t(61)); expect(await v()).toBe(t(20).toISOString())
  })
})

it('server og demo giver samme resultat i alle visninger og filtre', async () => {
  const { fund, noter } = lavDemo(), siden = new Date(Date.now() - 12 * 36e5).toISOString()
  await db.batch([
    db.prepare(`INSERT INTO indstillinger VALUES('forrige_besoeg',?)`).bind(siden),
    ...DEMOPROFILER.map(p => db.prepare('INSERT INTO soegeprofiler(id,navn,farve) VALUES(?,?,?)').bind(p.id, p.navn, p.farve)),
    ...fund.flatMap(f => [
      db.prepare('INSERT INTO fund(id,platform_id,ekstern_id,url,afsender_navn,afsender_handle,forum,overskrift,tekst,soegetekst,registreret,manuel,score,hoej_aktivitet,slettet_hos_kilden) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        .bind(f.id, f.platform, f.url, f.url, f.afsenderNavn, f.afsenderHandle, f.forum, f.overskrift, f.tekst, normaliser([f.overskrift, f.tekst, f.afsenderNavn, f.afsenderHandle, f.forum].filter(Boolean).join('\n')), f.registreret, +f.manuel, f.score, +f.hoejAktivitet, f.slettet),
      db.prepare('INSERT INTO arbejde VALUES(?,?,?,?,?)').bind(f.id, f.status, +f.gemt, f.opfoelgning, 'x'),
      ...f.match.map(m => db.prepare('INSERT INTO fund_match VALUES(?,?,?)').bind(f.id, m.profil, m.ord)),
    ]),
    ...noter.map(n => db.prepare('INSERT INTO noter(fund_id,tekst,soegetekst,oprettet,aendret) VALUES(?,?,?,?,?)').bind(n.fund, n.tekst, normaliser(n.tekst), n.oprettet, n.aendret)),
  ])
  const v: { visning: Visning; profil?: number; q?: string }[] = [...(['alle', 'nye', 'doegn', 'gemte', 'opfoelgning', 'arkiv'] as Visning[]).map(visning => ({ visning })), ...[1, 2, 5, 6].map(profil => ({ visning: 'profil' as Visning, profil })), ...['skimmelsvamp', 'fensmark lukning', 'OE', 'findesikke'].map(q => ({ visning: 'soeg' as Visning, q }))]
  let traf = 0
  for (const x of v) for (const filter of ['alle', 'ulaeste', 'manuel', 'aktivitet', 'relevans', 'p:bluesky', 'p:web', 's:publiceret'] as Filter[]) {
    const s = { ...x, filter }, a = (await hentFund(db, s)).fund.map(f => f.id)
    expect(a, JSON.stringify(s)).toEqual(fund.filter(f => passer(f, noter.filter(n => n.fund === f.id), s, siden, new Date())).sort((p, q) => sorter(p, q, x.visning === 'opfoelgning')).map(f => f.id))
    traf += a.length
  }
  expect(traf).toBeGreaterThan(60)
})
