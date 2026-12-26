import { env, SELF } from 'cloudflare:test'
import { beforeEach, describe, expect, it } from 'vitest'
import { MIGRERINGER, migrer } from '../src/worker/skema'
import { besoeg, hentFund } from '../src/worker/fund'
import { gennemgaa, hentKilder, hentPlatforme } from '../src/worker/kilder'
import { passer, sorter } from '../src/faelles/filter'
import { lavDemo, DEMOPLATFORME } from '../src/web/lager/demodata'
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
  await db.batch(['kontaktpersoner', 'sag_fund', 'sager', 'sagsforslag', 'gennemgange', 'manuelle_kilder', 'person_profiler', 'personer', 'sessioner', 'loginforsoeg', 'noter', 'fund_tags', 'tags', 'fund_match', 'fund_person', 'arbejde', 'fund', 'indstillinger', 'huskede_id', 'overvaagede_konti', 'scanningskoe', 'scanningslog', 'kvoteforbrug'].map(t => db.prepare('DELETE FROM ' + t)).concat(db.prepare('DELETE FROM platforme WHERE egen=1')))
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
    for (const [m, s] of [['GET', 'fund'], ['GET', 'fund/1'], ['GET', 'overblik'], ['GET', 'indstillinger'], ['GET', 'kilder'], ['POST', 'kilder'], ['DELETE', 'kilder/1'], ['POST', 'gennemgang/1'], ['GET', 'personer'], ['POST', 'personer'], ['PUT', 'platforme/web'], ['DELETE', 'fund'], ['GET', 'profiler'], ['PUT', 'profiler/1'], ['GET', 'integration'], ['GET', 'kopi'], ['POST', 'kopi/flet'], ['POST', 'kopi/erstat'], ['POST', 'kopi/taget'], ['GET', 'eksport'], ['GET', 'sager'], ['POST', 'sager'], ['GET', 'sager/1'], ['PUT', 'sager/1'], ['DELETE', 'sager/1'], ['POST', 'sagfund/1'], ['PUT', 'forslag/1'], ['PUT', 'graenser'], ['POST', 'moenstre'], ['POST', 'kontakter'], ['DELETE', 'kontakter/1'], ['GET', 'statistik'], ['POST', 'scan'], ['POST', 'scan/trin'], ['POST', 'omregn'], ['GET', 'relevans'], ['POST', 'ignorer/1'], ['PATCH', 'fund'], ['POST', 'fund'], ['POST', 'noter'], ['PUT', 'tags/1'], ['DELETE', 'noter/1'], ['POST', 'logud'], ['GET', 'findesikke']]) expect((await kald(m, s)).s, `${m} ${s}`).toBe(401)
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
    expect(fund).toMatchObject({ platform: 'facebook', manuel: true, status: 'laest', gemt: false, tags: [], match: [], personer: [] })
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
  it('vurderer egne opslag uden aktivitet og regner om til 100', async () => {
    const id = await ny(1, { tekst: 'Lukning af skolen i Fensmark. Kommunen indkalder til borgermøde' }), { fund } = (await kald('GET', 'fund/' + id)).j
    expect([...new Set(fund.match.map((m: any) => m.profil))].sort()).toEqual([1, 3, 5])
    expect(fund.forklaring.some((g: any) => g.slags === 'aktivitet')).toBe(false)
    expect(fund.score).toBe(fund.forklaring.reduce((s: number, g: any) => s + g.point, 0)); expect(fund.score).toBeGreaterThan(80)
  })
  it('sletter for altid, også noter og emneord, og kun det valgte', async () => {
    const a = await ny(1), b = await ny(2); await kald('POST', 'noter', { fund: a, tekst: 'x' }); await kald('PUT', 'tags/' + a, { tags: ['test'] })
    expect((await kald('DELETE', 'fund', { ider: [a] })).s).toBe(200)
    expect((await kald('GET', 'fund/' + a)).s).toBe(404); expect((await kald('GET', 'fund/' + b)).s).toBe(200)
    expect(await db.prepare('SELECT (SELECT count(*) FROM noter)+(SELECT count(*) FROM tags) n').first('n')).toBe(0)
    expect(await ny(1)).toBeGreaterThan(0) // et eget opslag kan gemmes igen
    expect((await kald('DELETE', 'fund', { ider: [] })).s).toBe(400)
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

describe('kilder', () => {
  beforeEach(ind)
  const type = async (p: string, n: string) => (await hentPlatforme(db)).find(x => x.id === p)!.typer.find(t => t.navn === n)!.id
  const ny = async (x = {}) => { const t = await type('facebook', 'Gruppe'); return kald('POST', 'kilder', { kilder: [{ navn: 'Os', url: 'https://facebook.com/groups/1', typeId: t, hyppighed: 7, ...x }] }) }
  const foerste = async (nu?: Date) => (await hentKilder(db, nu)).kilder[0]
  it('server og demo har samme platforme, typer og søgeadresser', async () => {
    const u = (l: any[]) => l.map(p => [p.id, p.navn, p.soegeskabelon, p.typer.map((t: any) => t.navn)])
    expect(u(DEMOPLATFORME)).toEqual(u(await hentPlatforme(db)))
  })
  it('opretter, springer dubletter over og afviser det ugyldige', async () => {
    expect((await ny()).j).toEqual({ oprettet: 1, fandtes: 0 })
    expect((await ny({ url: 'https://m.facebook.com/groups/1/?ref=x' })).j).toEqual({ oprettet: 0, fandtes: 1 })
    expect((await ny({ navn: ' ' })).s).toBe(400)
    expect((await ny({ url: 'javascript:1' })).s).toBe(400)
    expect((await ny({ url: 'https://a.dk/2', typeId: 99999 })).s).toBe(400)
    expect(await foerste()).toMatchObject({ platform: 'facebook', type: 'Gruppe', hyppighed: 7, aktiv: true, sidst: null, idag: null })
  })
  it('bliver ikke set af at blive åbnet, men af at blive markeret, og det kan fortrydes', async () => {
    await ny(); const k = await foerste()
    const g = (await kald('POST', 'gennemgang/' + k.id, { resultat: 'gennemgaaet' })).j
    const e = await foerste(); expect(e.idag).toBe('gennemgaaet'); expect(e.naeste > k.naeste).toBe(true)
    await kald('DELETE', 'gennemgang/' + g.id, { foer: g.foer })
    expect(await foerste()).toEqual(k)
    expect((await kald('POST', 'gennemgang/' + k.id, { resultat: 'x' })).s).toBe(400)
  })
  it('skifter dag ved dansk midnat', async () => {
    await ny({ hyppighed: 1 }); const { id } = await foerste()
    await gennemgaa(db, id, 'gennemgaaet', new Date('2026-12-26T22:59:00Z')) // 23.59
    expect((await foerste(new Date('2026-12-26T22:59:30Z')))).toMatchObject({ idag: 'gennemgaaet', naeste: '2026-12-27' })
    expect((await foerste(new Date('2026-12-26T23:01:00Z'))).idag).toBe(null)
  })
  it('springer over til i morgen uden at tælle som set', async () => {
    await ny(); const { id } = await foerste(), nu = new Date('2026-12-26T08:00:00Z')
    await gennemgaa(db, id, 'sprunget_over', nu)
    expect(await foerste(nu)).toMatchObject({ idag: 'sprunget_over', sidst: null, naeste: '2026-12-27' })
  })
  it('regner ny dag, når hyppigheden ændres, men ikke ellers', async () => {
    await ny(); let k = await foerste(); await kald('POST', 'gennemgang/' + k.id, { resultat: 'gennemgaaet' }); const n = (await foerste()).naeste
    await kald('PUT', 'kilder/' + k.id, { ...k, navn: 'Nyt navn' }); k = await foerste(); expect([k.navn, k.naeste]).toEqual(['Nyt navn', n])
    await kald('PUT', 'kilder/' + k.id, { ...k, hyppighed: 1 }); expect((await foerste()).naeste < n).toBe(true)
  })
  it('styrer egne platforme og beskytter dem, der er i brug', async () => {
    const id = (await kald('POST', 'platforme', { navn: 'Threads', vaert: 'threads.com', soegeskabelon: 'https://threads.com/search?q={q}' })).j.id
    expect((await kald('POST', 'fund', { url: 'https://www.threads.com/@a/post/1' })).s).toBe(201)
    expect((await kald('GET', 'fund')).j.fund[0].platform).toBe(id)
    expect((await kald('DELETE', 'platforme/' + id)).s).toBe(409)
    await kald('PUT', 'platforme/facebook', { navn: 'Kapret', farve: '#000000', soegeskabelon: 'https://facebook.com/s?q={q}' })
    expect((await hentPlatforme(db)).find(p => p.id === 'facebook')).toMatchObject({ navn: 'Facebook', farve: null, soegeskabelon: 'https://facebook.com/s?q={q}' })
    await kald('DELETE', 'platforme/facebook'); expect((await hentPlatforme(db)).some(p => p.id === 'facebook')).toBe(true)
  })
  it('gemmer personer, og profiler på runden overlever, at personen slettes', async () => {
    const [id] = (await kald('POST', 'personer', { personer: [{ navn: 'Test Person', parti: 'P', kommune: 'Faxe', profiler: ['https://facebook.com/tp', 'https://x.com/tp'] }] })).j
    let p = (await kald('GET', 'personer')).j[0]; expect(p.profiler.map((x: any) => x.platform).sort()).toEqual(['facebook', 'x'])
    const pr = p.profiler.find((x: any) => x.platform === 'x')
    await kald('POST', 'kilder', { kilder: [{ navn: 'TP', url: pr.url, typeId: await type('x', 'Profil'), personProfilId: pr.id }] })
    p = (await kald('GET', 'personer')).j[0]; expect(p.profiler.find((x: any) => x.platform === 'x').paaRunden).toBe(true)
    await kald('PUT', 'personer/' + id, { ...p, navn: 'Nyt', profiler: ['https://x.com/tp'] }); p = (await kald('GET', 'personer')).j[0]; expect([p.navn, p.profiler.length, p.profiler[0].id]).toEqual(['Nyt', 1, pr.id])
    await kald('DELETE', 'personer/' + id); expect(await foerste()).toMatchObject({ navn: 'TP', personProfilId: null })
  })
  it('tæller ikke egne opslag som nye fund', async () => {
    await kald('POST', 'fund', { url: 'https://a.dk/1' })
    expect((await kald('GET', 'overblik')).j).toMatchObject({ nye: 0, doegn: 1 })
  })
})

it('server og demo giver samme resultat i alle visninger og filtre', async () => {
  const { fund, noter } = lavDemo(), siden = new Date(Date.now() - 12 * 36e5).toISOString()
  await db.batch([
    db.prepare(`INSERT INTO indstillinger VALUES('forrige_besoeg',?)`).bind(siden),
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
