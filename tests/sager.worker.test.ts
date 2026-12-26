import { env, SELF } from 'cloudflare:test'
import { beforeEach, describe, expect, it } from 'vitest'
import { migrer } from '../src/worker/skema'
import { koer, ryd, saet, sletFund } from '../src/worker/scan'
import * as S from '../src/worker/sager'
import { aendr, hentEt, hentOverblik, nyNote, tilfoej } from '../src/worker/fund'
import { goerKlar, vurder } from '../src/faelles/regler'
import { lavGrupper } from '../src/faelles/moenstre'
import { STANDARDINSTITUTION, STANDARDPROFILER, STANDARDSIGNAL, STANDARDVAEGTE } from '../src/faelles/standard'
import { lavDemo } from '../src/web/lager/demodata'
import type { Fund } from '../src/faelles/typer'

const db = (env as any).DB as D1Database, iso = (timer: number) => new Date(Date.now() - timer * 36e5).toISOString()
const k = goerKlar({ profiler: STANDARDPROFILER, personer: [], signal: STANDARDSIGNAL, institution: STANDARDINSTITUTION, vaegte: STANDARDVAEGTE, normalSvar: null })
let n = 0
/** Et automatisk fund, som scanningen ville have gemt det */
async function fund(tekst: string, x: { a?: string; t?: number; status?: string } = {}) {
  const id = ++n, a = x.a ?? 'did:' + id, t = iso(x.t ?? 2), v = vurder(k, { tekst, tid: t, svar: 0, reaktioner: 0, delinger: 0, manuel: false }, new Date())
  await db.batch([
    db.prepare(`INSERT INTO fund(id,platform_id,ekstern_id,url,afsender_id,afsender_navn,afsender_handle,tekst,soegetekst,offentliggjort,registreret,score,score_forklaring) VALUES(?1,'bluesky',?2,?3,?4,?4,?5,?6,?6,?7,?7,?8,?9)`).bind(id, 'at://' + id, 'https://a.dk/' + id, a, '@' + a, tekst, t, v.score, JSON.stringify(v.forklaring)),
    db.prepare('INSERT INTO arbejde(fund_id,status,aendret) VALUES(?,?,?)').bind(id, x.status ?? 'ulaest', t),
    ...v.match.map(m => db.prepare('INSERT INTO fund_match VALUES(?,?,?)').bind(id, m.profil, m.ord)),
  ]); return id
}
const T = ['Nu lukker skolen i Fensmark. Hvor skal børnene hen?', 'Vi er mange i Fensmark, der er vrede over, at skolen lukker til sommer.', 'Hørte lige, at skolen lukker. Trist dag for Fensmark og for os forældre.']
const tre = async () => { const i: number[] = []; for (const t of T) i.push(await fund(t)); return i }
beforeEach(async () => {
  await migrer(db); n = 0
  await db.batch(['kontaktpersoner', 'sag_fund', 'sager', 'sagsforslag', 'noter', 'fund_match', 'fund_person', 'arbejde', 'fund', 'indstillinger', 'huskede_id', 'scanningskoe', 'kvoteforbrug'].map(t => db.prepare('DELETE FROM ' + t)))
})

describe('mulige historier', () => {
  it('foreslår én historie, når tre afsendere nævner samme sted og emne', async () => {
    const i = await tre(); await fund('Fint vejr i Fensmark'); await S.koerMoenstre(db)
    const { forslag } = await S.hentSager(db); expect(forslag).toHaveLength(1); expect(forslag[0].fund.map(f => f.id).sort()).toEqual(i)
    expect(forslag[0]).toMatchObject({ steder: ['Fensmark'], uafhaengige: 3, kopier: [], sag: null }); expect(forslag[0].emner).toContain('lukker'); expect((await hentOverblik(db)).forslag).toBe(1)
    await S.koerMoenstre(db); expect((await S.hentSager(db)).forslag).toHaveLength(1)
  })
  it('lader sig ikke narre af genopslag, én ivrig afsender, gamle eller irrelevante opslag', async () => {
    for (const a of ['a', 'b', 'c']) await fund(T[1], { a })
    for (const t of T) await fund(t.replace('Fensmark', 'Haslev'), { a: 'ivrig' })
    for (const [i, t] of T.entries()) await fund(t.replace('Fensmark', 'Karise'), i ? {} : { t: 80 })
    for (const [i, t] of T.entries()) await fund(t.replace('Fensmark', 'Rønnede'), i ? {} : { status: 'irrelevant' })
    await S.koerMoenstre(db); expect((await S.hentSager(db)).forslag).toEqual([])
  })
  it('samler på tværs af platforme', async () => {
    await fund(T[0]); await fund(T[1]); await tilfoej(db, { url: 'https://facebook.com/groups/1/posts/1', tekst: T[2], afsender: 'Eva' })
    expect(await db.prepare(`SELECT vaerdi FROM indstillinger WHERE noegle='moenstre_venter'`).first('vaerdi')).toBe('1')
    // Cron finder det selv, også uden Bluesky
    await koer({}, db, { laest: 0, skrevet: 0, kald: 0 }); await koer({}, db, { laest: 0, skrevet: 0, kald: 0 })
    const { forslag } = await S.hentSager(db); expect(new Set(forslag[0].fund.map(f => f.platform)).size).toBe(2)
  })
  it('husker et nej, også efter en ny gennemgang, og det kan fortrydes', async () => {
    await tre(); await S.koerMoenstre(db); const [f] = (await S.hentSager(db)).forslag
    await S.saetForslag(db, f.id, 'afvist'); await fund('Skolen lukker i Fensmark, og ingen har spurgt lærerne'); await S.koerMoenstre(db); expect((await S.hentSager(db)).forslag).toEqual([])
    await S.saetForslag(db, f.id, 'ny'); expect((await S.hentSager(db)).forslag).toHaveLength(1); await expect(S.saetForslag(db, f.id, 'x')).rejects.toThrow()
  })
  it('melder et nyt opslag om en sag, der allerede er samlet', async () => {
    const i = await tre(); await S.koerMoenstre(db); const [f] = (await S.hentSager(db)).forslag, id = await S.nySag(db, { titel: 'Skolen', ider: i, forslag: f.id })
    await S.koerMoenstre(db); expect((await S.hentSager(db)).forslag).toEqual([])
    const ny = await fund('Skolen lukker i Fensmark, og ingen har spurgt lærerne'); await S.koerMoenstre(db)
    const [g] = (await S.hentSager(db)).forslag; expect(g.sag).toEqual({ id, titel: 'Skolen' }); expect(g.fund.map(x => x.id)).toContain(ny)
    await S.laegISag(db, id, [ny], g.id); expect((await S.hentSager(db)).forslag).toEqual([])
  })
  it('et forslag forsvinder, når opslagene fravælges eller samles i hånden', async () => {
    const i = await tre(); await S.koerMoenstre(db); await aendr(db, [i[0]], { status: 'irrelevant' }); expect((await S.hentSager(db)).forslag).toEqual([]); expect((await hentOverblik(db)).forslag).toBe(0)
    await aendr(db, [i[0]], { status: 'laest' }); await S.koerMoenstre(db); expect((await S.hentSager(db)).forslag).toHaveLength(1); await S.nySag(db, { titel: 'x', ider: i }); expect((await S.hentSager(db)).forslag).toEqual([])
  })
  it('følger grænserne', async () => {
    await fund(T[0]); await fund(T[1]); await S.koerMoenstre(db); expect((await S.hentSager(db)).forslag).toEqual([])
    await S.gemGraenser(db, { afsendere: 2, timer: 24 }); expect(await S.hentSager(db)).toMatchObject({ graenser: { afsendere: 2, timer: 24 }, forslag: [{ uafhaengige: 2 }] })
    for (const g of [{ afsendere: 1, timer: 24 }, { afsendere: 3, timer: 5 }]) await expect(S.gemGraenser(db, g)).rejects.toThrow()
  })
  it('måler stigning mod det normale og er tavs de første 14 dage', async () => {
    for (let i = 0; i < 6; i++) await fund('Haslev i dag ' + i)
    await saet(db, 'maaling_start', iso(24 * 10)).run(); await S.koerMoenstre(db); expect(await hentOverblik(db)).toMatchObject({ maaledage: 10, stigninger: [] })
    for (let i = 0; i < 8; i++) await fund('Haslev før ' + i, { t: 30 + i * 24 })
    await saet(db, 'maaling_start', iso(24 * 16)).run(); await S.koerMoenstre(db); expect((await hentOverblik(db)).stigninger).toEqual([{ ord: 'Haslev', nu: 6, normalt: .5, slags: 'stigning' }])
  })
  it('server og demo finder de samme grupper', async () => {
    for (const t of [...T, 'Byrådet i Haslev lukker skolen', 'Politiet har spærret vejen i Karise efter ulykke', 'Ulykke i Karise', 'Karise: endnu en ulykke ved krydset']) await fund(t)
    const f = (await Promise.all([...Array(n)].map((_, i) => hentEt(db, i + 1)))).map(x => x.fund as Fund), g = lavGrupper(f, new Set([1, 2]), { afsendere: 3, timer: 72 }, Date.now())
    expect(g.length).toBeGreaterThan(2); await S.koerMoenstre(db); expect((await S.hentSager(db)).forslag.map(x => x.steder[0]).sort()).toEqual([...new Set(g.map(x => x.sted))].sort())
  })
  it('holder et stort døgn inde på få læsninger', async () => {
    const st = lavDemo().fund.length; expect(st).toBeGreaterThan(0)
    for (let i = 0; i < 120; i++) await fund(`${T[i % 3]} Egen tanke nummer ${i} om ${i * 31} og ${i * 17}`)
    const t = performance.now(); await S.koerMoenstre(db); expect((await S.hentSager(db)).forslag).toHaveLength(1); expect(performance.now() - t).toBeLessThan(2000)
  })
})

describe('sager', () => {
  it('samler opslag, noter og kontakter, og sletning rører ikke opslagene', async () => {
    const i = await tre(), id = await S.nySag(db, { titel: ' Skolen ', ider: i }); await nyNote(db, { sag: id }, 'Ring'); const kt = await S.nyKontakt(db, { sag: id }, { navn: 'Eva', telefon: '12 34' })
    await S.retSag(db, id, { status: 'artikelide', opfoelgning: '2027-01-02' }); const d = await S.hentSag(db, id)
    expect(d.sag).toMatchObject({ titel: 'Skolen', status: 'artikelide', antalFund: 3, antalNoter: 1, platforme: ['bluesky'] }); expect(d.kontakter).toEqual([kt]); expect((await hentEt(db, i[0])).fund.sager).toEqual([{ id, titel: 'Skolen' }])
    expect((await hentOverblik(db))).toMatchObject({ sager: 1, kommende: [{ id, titel: 'Skolen', dato: '2027-01-02', sag: true }] })
    await S.tagUdAfSag(db, id, [i[0]]); expect((await S.hentSag(db, id)).fund).toHaveLength(2)
    await S.sletSag(db, id); expect(await db.prepare('SELECT (SELECT count(*) FROM noter)+(SELECT count(*) FROM kontaktpersoner)+(SELECT count(*) FROM sag_fund) n').first('n')).toBe(0); expect(await db.prepare('SELECT count(*) n FROM fund').first('n')).toBe(3)
  })
  it('afviser det ugyldige', async () => {
    const id = await S.nySag(db, { titel: 'a' })
    for (const p of [() => S.nySag(db, { titel: ' ' }), () => S.retSag(db, id, { status: 'ulaest' }), () => S.retSag(db, id, { opfoelgning: 'i morgen' }), () => S.retSag(db, 999, { titel: 'x' }), () => S.hentSag(db, 999), () => S.laegISag(db, 999, [1]), () => S.laegISag(db, id, ['1']), () => S.nyKontakt(db, { sag: 999 }, { navn: 'x' }), () => S.nyKontakt(db, { sag: id }, { navn: '' }), () => nyNote(db, { sag: 999 }, 'x'), () => S.hentStatistik(db, 3)]) await expect(p()).rejects.toThrow()
  })
  it('oprydning rører ikke fund, der ligger i en sag eller har en kontakt', async () => {
    const [a, b, c] = [await fund('x', { t: 24 * 100 }), await fund('y', { t: 24 * 100 }), await fund('z', { t: 24 * 100 })]
    await S.nySag(db, { titel: 's', ider: [a] }); await S.nyKontakt(db, { fund: b }, { navn: 'Eva' }); await ryd(db)
    expect((await db.prepare('SELECT id FROM fund ORDER BY id').all()).results.map((x: any) => x.id)).toEqual([a, b]); expect(c).toBe(3)
    await db.batch(sletFund(db, [a, b])); expect(await db.prepare('SELECT count(*) n FROM kontaktpersoner').first('n')).toBe(0)
  })
  it('statistik ser, hvad der blev brugt', async () => {
    const i = await tre(); await S.nySag(db, { titel: 's', ider: [i[0]] }); await aendr(db, [i[1]], { status: 'irrelevant' }); const s = await S.hentStatistik(db, 7)
    expect(s).toMatchObject({ ialt: 3, brugt: 1, irrelevant: 1, ulaest: 1, historier: 1 }); expect(s.profiler[0]).toEqual({ navn: 'Næstved', fund: 3, brugt: 1, irrelevant: 1 }); expect(s.pr).toHaveLength(7)
  })
})
it('kræver login', async () => expect((await SELF.fetch('https://kr.test/api/sager')).status).toBe(401))
