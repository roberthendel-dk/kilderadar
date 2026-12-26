import { env } from 'cloudflare:test'
import { beforeEach, describe, expect, it } from 'vitest'
import { migrer } from '../src/worker/skema'
import { gendan, hentEksport, hentKopi, kopiTaget } from '../src/worker/kopi'
import { laesKopi, pakKopi } from '../src/faelles/kopi'
import { aendr, hentEt, hentFund, hentOverblik, nyNote, retNote, saetTags, slet, tilfoej } from '../src/worker/fund'
import { hentSag, hentSager, nyKontakt, nySag, retSag } from '../src/worker/sager'
import { gennemgaa, hentKilder, hentPersoner, nyeKilder, nyePersoner, nyPlatform } from '../src/worker/kilder'
import { gemProfil, hentProfiler, hentRelevans } from '../src/worker/profiler'
import { koer, omregnTrin, saet } from '../src/worker/scan'
import type { Eksport } from '../src/faelles/typer'

const db = (env as any).DB as D1Database, T = '2026-12-20T10:00:00.000Z'
const TABELLER = ['kontaktpersoner', 'sag_fund', 'sager', 'sagsforslag', 'noter', 'fund_tags', 'tags', 'fund_match', 'fund_person', 'arbejde', 'aktivitet', 'fund', 'gennemgange', 'manuelle_kilder', 'overvaagede_konti', 'person_profiler', 'personer', 'indstillinger', 'huskede_id', 'scanningskoe', 'kvoteforbrug', 'gendan_data']
const bsky = async (n: number) => {
  await db.batch([db.prepare(`INSERT INTO fund(platform_id,ekstern_id,url,afsender_id,afsender_navn,tekst,soegetekst,offentliggjort,registreret,opdateret,score) VALUES('bluesky',?1,?2,'did:a','Eva','Lukning i Fensmark','lukning i fensmark',?3,?3,?3,70)`).bind('at://did:plc:a/app.bsky.feed.post/p' + n, 'https://bsky.app/' + n, T)])
  const id = (await db.prepare('SELECT max(id) i FROM fund').first<number>('i'))!; await db.batch([db.prepare('INSERT INTO arbejde(fund_id,aendret) VALUES(?,?)').bind(id, T), db.prepare(`INSERT INTO fund_match VALUES(?,1,'Fensmark')`).bind(id)]); return id
}
/** En database med lidt af det hele */
async function fyld() {
  const eg = await nyPlatform(db, { navn: 'Lokalforum', farve: '#112233', vaert: 'forum.eksempel.dk', soegeskabelon: '' } as any)
  const egen = await tilfoej(db, { url: 'https://facebook.com/groups/1/posts/1', tekst: 'Æblerne i Næstved', afsender: 'Bo' }), a = await bsky(1); await bsky(2)
  await nyNote(db, { fund: a }, 'Ring til "Eva"\nog spørg'); await saetTags(db, a, ['skole', 'miljø']); await aendr(db, [a], { gemt: true, status: 'research', opfoelgning: '2027-01-02' })
  const s = await nySag(db, { titel: 'Skolen', ider: [a, egen] }); await nyNote(db, { sag: s }, 'Vinkel'); await nyKontakt(db, { sag: s }, { navn: 'Eva' }); await nyKontakt(db, { fund: a }, { navn: 'Bo', telefon: '12' })
  await nyePersoner(db, [{ navn: 'Eva Test', kommune: 'Næstved', parti: 'A', navneformer: ['E. Test'], profiler: ['https://bsky.app/profile/eva.bsky.social'], flertydigt: true } as any])
  await db.prepare(`INSERT INTO overvaagede_konti(ekstern_id,navn,person_profil_id,kun_match) SELECT 'did:eva','Eva',id,0 FROM person_profiler`).run()
  const type = (await hentKilder(db)).platforme.find(p => p.id === eg)!.typer[0].id
  await nyeKilder(db, [{ navn: 'Forum', url: 'https://forum.eksempel.dk/a', typeId: type, prioritet: 1, hyppighed: 7 } as any]); await gennemgaa(db, (await hentKilder(db)).kilder[0].id, 'gennemgaaet')
  await gemProfil(db, null, { navn: 'Vand', farve: '#123456', aktiv: true, erSted: false, stederFra: [2], sprog: 'alle', ord: [{ ord: 'vandværk', match: 'starter_med', rolle: 'mindst_et', undtagelser: ['x'] }] })
  await saet(db, 'navn', 'Åse').run(); await saet(db, 'ryd_laest', '120').run()
  return { a, egen, s }
}
/** Alt undtagen numre, der gerne må skifte */
const billede = async () => {
  const p = await hentProfiler(db), nr = new Map(p.map(x => [x.id, x.navn])), k = await hentKilder(db)
  return {
    fund: (await hentFund(db, { visning: 'gemte', filter: 'alle' })).fund.concat((await hentFund(db, { visning: 'alle', filter: 'manuel' })).fund).map(({ id, tekst, afsenderNavn, sager, match, manuel, afsenderHandle, forklaring, score, ...f }) => ({ ...f, tags: [...f.tags].sort(), sager: sager.map(s => s.titel), match: match.map(m => nr.get(m.profil)), manuel, tekst: manuel ? tekst : null })),
    sager: (await hentSager(db)).sager.map(({ id, ...s }) => s), personer: (await hentPersoner(db)).map(({ id, profiler, ...x }) => ({ ...x, profiler: profiler.map(({ id, ...y }) => y) })),
    kilder: k.kilder.map(({ id, typeId, personProfilId, ...x }) => x), platforme: k.platforme.map(({ typer, ...x }) => ({ ...x, typer: typer.map(t => t.navn) })), profiler: p.map(({ id, stederFra, ...x }) => ({ ...x, steder: stederFra.map(s => nr.get(s)) })), relevans: await hentRelevans(db),
    valg: (await db.prepare(`SELECT * FROM indstillinger WHERE noegle IN('navn','ryd_laest')`).all()).results,
  }
}
const kopi = async () => laesKopi(await hentKopi(db)), pak = async () => pakKopi(await kopi())
const PROFILER = `DELETE FROM soegeprofiler WHERE id>6`
beforeEach(async () => { await migrer(db); await db.batch([...TABELLER.map(t => db.prepare('DELETE FROM ' + t)), db.prepare('DELETE FROM platforme WHERE egen=1'), db.prepare(PROFILER)]) })

describe('sikkerhedskopi', () => {
  it('indeholder kun arbejdet, aldrig hemmeligheder eller andres tekst fra Bluesky', async () => {
    await fyld(); await saet(db, 'bluesky_session', 'HEMMELIG').run(); const t = await hentKopi(db), k = laesKopi(t)
    expect(t).not.toContain('HEMMELIG'); expect(t).not.toContain('Lukning i Fensmark'); expect(k.data.fund).toHaveLength(2); expect(k.data.fund[0].tekst).toBe('Æblerne i Næstved')
  })
  it('erstat: tømt database bliver præcis som før', async () => {
    const { s } = await fyld(), foer = await billede(), p = await pak(), sag = await hentSag(db, s)
    await db.batch([...TABELLER.map(t => db.prepare('DELETE FROM ' + t)), db.prepare('DELETE FROM soegeprofiler'), db.prepare('DELETE FROM scoreregler'), db.prepare('DELETE FROM platforme WHERE egen=1')])
    expect(await gendan(db, 'erstat', p)).toMatchObject({ fund: 2, noter: 2, sager: 1, kontakter: 2, kilder: 1, personer: 1, profiler: 7 }); expect(await billede()).toEqual(foer)
    const ny = await hentSag(db, (await hentSager(db)).sager[0].id); expect(ny.noter.map(n => n.tekst)).toEqual(sag.noter.map(n => n.tekst)); expect(ny.kontakter[0].navn).toBe('Eva'); expect(ny.fund).toHaveLength(2)
    expect(await db.prepare('SELECT count(*) n FROM gendan_data').first('n')).toBe(0)
  })
  it('erstat: fjerner det, der er kommet til siden', async () => {
    await fyld(); const p = await pak(), foer = await billede(); await tilfoej(db, { url: 'https://facebook.com/groups/1/posts/2', tekst: 'Ny' }); await nySag(db, { titel: 'Ny sag' }); await gendan(db, 'erstat', p); expect(await billede()).toEqual(foer)
  })
  it('flet: to gange ændrer ingenting, og intet slettes', async () => {
    await fyld(); const p = await pak(); await nySag(db, { titel: 'Ny sag' }); const foer = await billede()
    for (let i = 0; i < 2; i++) expect(Object.values(await gendan(db, 'flet', p)).every(n => n === 0)).toBe(true); expect(await billede()).toEqual(foer)
  })
  it('flet: henter slettet arbejde tilbage, og den nyeste udgave vinder', async () => {
    const { a, egen, s } = await fyld(), d = await hentEt(db, a), p = await pak(); await new Promise(r => setTimeout(r, 5))
    await slet(db, [egen]); await retSag(db, s, { titel: 'Skolen lukker' }); await retNote(db, d.noter[0].id, 'Nyere'); await aendr(db, [a], { status: 'publiceret' })
    expect(await gendan(db, 'flet', p)).toMatchObject({ fund: 1, noter: 0, sager: 0 }); const ny = await hentSag(db, s)
    expect(ny.sag.titel).toBe('Skolen lukker'); expect(ny.fund).toHaveLength(2); const e = await hentEt(db, a); expect([e.fund.status, e.noter[0].tekst]).toEqual(['publiceret', 'Nyere'])
  })
  it('en ødelagt kopi ændrer ingenting', async () => {
    await fyld(); const p = await pak(), foer = await billede()
    for (const x of [p.replace('"status":"research"', '"status":"hacket"'), p.replace('sager[{', 'sager[{{'), 'fremmed[{"a":1}]', '']) await expect(gendan(db, 'erstat', x)).rejects.toThrow()
    await expect(gendan(db, 'andet', p)).rejects.toThrow(); expect(await billede()).toEqual(foer); expect(await db.prepare('SELECT count(*) n FROM gendan_data').first('n')).toBe(0)
  })
  it('afviser forkerte filer, før noget sendes', async () => {
    await fyld(); const t = await hentKopi(db), k = JSON.parse(t)
    for (const x of [t.slice(0, -40), '{}', '[]', JSON.stringify({ ...k, version: 99 }), JSON.stringify({ ...k, data: { ...k.data, noter: undefined } }), t.replace('https://bsky.app/1', 'javascript:alert(1)'), t.replace('"status":"research"', '"status":"x"')]) expect(() => laesKopi(x)).toThrow()
  })
  it('et farligt link kommer aldrig ind, heller ikke uden om browserens kontrol', async () => { await fyld(); await gendan(db, 'erstat', (await pak()).replaceAll('https://bsky.app/1', 'javascript:alert(1)')); expect(await db.prepare(`SELECT count(*) n FROM fund WHERE url LIKE 'java%'`).first('n')).toBe(0) })
  it('Scan nu henter teksten igen, og omregning sletter ikke etiketterne imens', async () => {
    await fyld(); await gendan(db, 'erstat', await pak()); while (await omregnTrin(db)); const id = (await db.prepare(`SELECT id FROM fund WHERE manuel=0`).first<number>('id'))!
    let f = (await hentEt(db, id)).fund; expect(f.tekst).toBe(null); expect(f.match).toHaveLength(1)
    const E = { BLUESKY_BRUGER: 'a.bsky.social', BLUESKY_APP_ADGANGSKODE: 'abcd-abcd-abcd-abcd' }
    const hent = async (u: string) => u.includes('createSession') ? Response.json({ accessJwt: 'A', refreshJwt: 'R', handle: 'a', did: 'did:plc:m', didDoc: { service: [{ id: '#atproto_pds', serviceEndpoint: 'https://pds.eksempel' }] } }) : Response.json({ posts: u.includes('getPosts') ? [{ uri: 'at://did:plc:a/app.bsky.feed.post/p1', cid: 'c', author: { did: 'did:plc:a', handle: 'eva.dk', displayName: 'Eva' }, record: { text: 'Lukning i Fensmark', createdAt: T }, indexedAt: T, replyCount: 1, likeCount: 2, repostCount: 0 }] : [] })
    await koer(E, db, { laest: 0, skrevet: 0, kald: 0 }, { hent: hent as any, manuel: true }); f = (await hentEt(db, id)).fund
    expect(f).toMatchObject({ tekst: 'Lukning i Fensmark', afsenderNavn: 'Eva', status: 'research', gemt: true, antalNoter: 1 }); expect(f.match.length).toBeGreaterThan(0)
  })
  it('tåler tusindvis af noter', async () => {
    const { a } = await fyld(); await db.prepare(`WITH RECURSIVE t(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM t WHERE i<3000) INSERT INTO noter(fund_id,tekst,soegetekst,oprettet,aendret) SELECT ?1,printf('%.300c','x')||i,'x','2026-01-01T00:00:00.'||i||'Z','2026-01-01T00:00:00Z' FROM t`).bind(a).run()
    const p = await pak(); expect(p.split('\n').filter(l => l.startsWith('noter')).length).toBeGreaterThan(1); expect((await gendan(db, 'erstat', p)).noter).toBe(3002)
  }, 60000)
  it('minder om en kopi, til den er taget', async () => {
    await db.prepare(`UPDATE skemaversion SET koert=? WHERE version=1`).bind(new Date(Date.now() - 40 * 864e5).toISOString()).run(); expect((await hentOverblik(db)).kopiDage).toBe(40); await kopiTaget(db); expect((await hentOverblik(db)).kopiDage).toBe(0)
  })
})
it('eksport: kun eget arbejde som standard og aldrig andres tekst fra Bluesky', async () => {
  const { s } = await fyld(), e: Eksport = JSON.parse(await hentEksport(db, false)); expect(e.fund.map(f => f.platform).sort()).toEqual(['Bluesky', 'Facebook']); const b = e.fund.find(f => f.platform === 'Bluesky')!
  expect(b).toMatchObject({ tekst: null, afsender: null, gemt: true, status: 'research', sager: [s], profiler: ['Næstved'] }); expect(e.fund.find(f => f.platform === 'Facebook')!.tekst).toBe('Æblerne i Næstved'); expect(e.noter).toHaveLength(2); expect(JSON.parse(await hentEksport(db, true)).fund).toHaveLength(3)
})
