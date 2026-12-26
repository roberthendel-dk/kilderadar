import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { gaetType, laesLink, laesListe } from '../src/faelles/link'
import { forsinket, naesteDag, runde, statusTekst } from '../src/faelles/runde'
import { dagStart } from '../src/faelles/tid'
import { laesPlatform } from '../src/faelles/platforme'
import { laesPersoner } from '../src/web/dele/Personer'
import { MIGRERINGER } from '../src/worker/skema'
import type { Kilde } from '../src/faelles/typer'

const k = (x: Partial<Kilde>): Kilde => ({ id: 1, navn: 'A', url: 'https://a.dk', platform: 'facebook', typeId: 1, type: 'Gruppe', omraade: null, kategori: null, prioritet: 2, hyppighed: 1, medlemmer: null, noter: null, aktiv: true, personProfilId: null, naeste: '2026-12-26', sidst: null, idag: null, ...x })
const I = '2026-12-26' // lørdag

describe('runden', () => {
  it('regner næste dag, også for hverdage og hen over sommertid', () => {
    expect(naesteDag(I, 1)).toBe('2026-12-27')
    expect(naesteDag('2026-12-25', 0)).toBe('2026-12-28') // fredag til mandag
    expect(naesteDag('2026-12-21', 0)).toBe('2026-12-22')
    expect(naesteDag('2027-03-27', 1)).toBe('2027-03-28')
    expect(naesteDag('2027-03-28', 1)).toBe('2027-03-29')
  })
  it('kender dansk døgnstart vinter, sommer og ved skift', () => {
    expect(dagStart(I)).toBe('2026-12-25T23:00:00.000Z')
    expect(dagStart('2026-07-01')).toBe('2026-06-30T22:00:00.000Z')
    expect(dagStart('2027-03-28')).toBe('2027-03-27T23:00:00.000Z')
    expect(dagStart('2027-03-29')).toBe('2027-03-28T22:00:00.000Z')
    expect(dagStart('2026-10-25')).toBe('2026-10-24T22:00:00.000Z')
  })
  it('viser forsinkelse, som "spring over" ikke skjuler', () => {
    const x = k({ sidst: '2026-12-22T08:00:00Z', naeste: I })
    expect(forsinket(x, I)).toBe(3)
    expect(statusTekst(x, I).t).toBe('3 dage forsinket')
    expect(forsinket({ ...x, naeste: '2026-12-27', idag: null }, '2026-12-27')).toBe(4)
    expect(forsinket(k({}), I)).toBe(0)
    expect(forsinket({ ...x, aktiv: false }, I)).toBe(0)
    // Set sent om aftenen dansk tid tæller for den danske dag
    expect(forsinket(k({ sidst: '2026-12-25T22:59:00Z' }), I)).toBe(0)
  })
  const l = [k({ id: 1, navn: 'B', prioritet: 2 }), k({ id: 2, navn: 'A', prioritet: 1, platform: 'x', omraade: 'Næstved' }), k({ id: 3, idag: 'gennemgaaet', naeste: '2026-12-27' }), k({ id: 4, idag: 'sprunget_over', naeste: '2026-12-27' }), k({ id: 5, naeste: '2026-12-30' }), k({ id: 6, aktiv: false }), k({ id: 7, navn: 'C', omraade: 'Faxe', sidst: '2026-12-20T08:00:00Z' })]
  it('tæller rigtigt og sorterer efter valget', () => {
    const r = runde(l, 'prioritet', null, I, ['facebook', 'x'])
    expect([r.set, r.sprunget, r.ialt]).toEqual([1, 1, 5])
    expect(r.koe.map(x => x.id)).toEqual([2, 7, 1])
    expect(runde(l, 'platform', null, I, ['facebook', 'x']).koe.map(x => x.id)).toEqual([7, 1, 2])
    expect(runde(l, 'omraade', null, I, []).koe.map(x => x.id)).toEqual([7, 2, 1])
    expect(runde(l, 'prioritet', 'x', I, [])).toMatchObject({ set: 0, ialt: 1 })
  })
})

describe('genkendelse', () => {
  it.each([
    ['https://www.facebook.com/groups/123', 'facebook', 'Gruppe'], ['https://facebook.com/events/1', 'facebook', 'Begivenheder'], ['https://facebook.com/enside', 'facebook', 'Side'], ['https://facebook.com/profile.php?id=1', 'facebook', 'Profil'],
    ['https://instagram.com/explore/tags/faxe', 'instagram', 'Hashtag'], ['https://instagram.com/explore/locations/1/a', 'instagram', 'Sted'], ['https://instagram.com/a', 'instagram', 'Profil'],
    ['https://www.tiktok.com/tag/a', 'tiktok', 'Hashtag'], ['https://tiktok.com/@a', 'tiktok', 'Profil'], ['https://linkedin.com/company/a', 'linkedin', 'Virksomhedsside'], ['https://linkedin.com/groups/1', 'linkedin', 'Gruppe'],
    ['https://x.com/i/lists/1', 'x', 'Liste'], ['https://x.com/a', 'x', 'Profil'], ['https://youtube.com/@a', 'youtube', 'Kanal'], ['https://youtube.com/playlist?list=1', 'youtube', 'Playliste'], ['https://reddit.com/r/a', 'reddit', 'Subreddit'],
    ['https://bsky.app/profile/a', 'bluesky', 'Profil'], ['https://bsky.app/profile/a/feed/b', 'bluesky', 'Feed'], ['https://debat.eksempel.dk/a', 'web', 'Forum'], ['https://eksempel.dk', 'web', 'Hjemmeside'],
  ])('%s', (u, p, t) => { const l = laesLink(u); expect([l.platform, gaetType(l.url, l.platform)]).toEqual([p, t]) })
  it('beholder www på ukendte sider, som måske ikke virker uden', () => expect(laesLink('https://www.eksempel.dk/a').url).toBe('https://www.eksempel.dk/a'))
  it('genkender egne platforme', () => expect(laesLink('https://www.threads.com/@a', [{ id: 'e1', vaert: 'threads.com' }]).platform).toBe('e1'))
  it('læser en blandet liste', () => {
    const l = laesListe('Os i byen; https://facebook.com/groups/12\nhttps://instagram.com/torvet - Torvet\n\nx.com/i/lists/9\nhttps://facebook.com/groups/77\ningen link her\nhttps://x.com/search?q=faxe%20ladeplads&f=live')
    expect(l.map(x => [x.navn, x.platform, x.type, !!x.fejl])).toEqual([['Os i byen', 'facebook', 'Gruppe', false], ['Torvet', 'instagram', 'Profil', false], ['x.com', 'x', 'Liste', false], ['facebook.com', 'facebook', 'Gruppe', false], ['ingen link her', 'web', '', true], ['Søgning: faxe ladeplads', 'x', 'Søgning', false]])
  })
  it('læser personer fra semikolon og regneark', () => expect(laesPersoner('A B; Parti; Faxe; Medlem\nC D\tP\n\n').map(p => [p.navn, p.parti, p.kommune])).toEqual([['A B', 'Parti', 'Faxe'], ['C D', 'P', undefined]]))
  it('afviser farlige søgeadresser', () => {
    for (const s of ['javascript:alert({q})', 'http://a.dk/{q}', 'https://a.dk/', 'https://{q}.dk/']) expect(() => laesPlatform({ navn: 'A', soegeskabelon: s }), s).toThrow()
    expect(laesPlatform({ navn: 'A', soegeskabelon: 'https://a.dk/s?q={q}', vaert: 'https://www.A.dk/x' })).toMatchObject({ vaert: 'a.dk' })
  })
})

it('opgraderer en database fra version 0.1 uden at røre data', () => {
  const d = new DatabaseSync(':memory:')
  MIGRERINGER[0].forEach(s => d.exec(s))
  d.exec(`INSERT INTO fund(id,platform_id,ekstern_id,url,registreret,tekst) VALUES(1,'facebook','a','a','x','Test');INSERT INTO arbejde(fund_id,gemt,aendret) VALUES(1,1,'x');INSERT INTO noter(fund_id,tekst,soegetekst,oprettet,aendret) VALUES(1,'min','min','x','x')`)
  MIGRERINGER[1].forEach(s => d.exec(s))
  expect(d.prepare('SELECT f.tekst,a.gemt,n.tekst note FROM fund f JOIN arbejde a ON a.fund_id=f.id JOIN noter n ON n.fund_id=f.id').get()).toMatchObject({ tekst: 'Test', gemt: 1, note: 'min' })
  expect(d.prepare(`SELECT count(*) n FROM platforme p WHERE NOT EXISTS(SELECT 1 FROM kildetyper WHERE platform_id=p.id)`).get()).toMatchObject({ n: 0 })
})
