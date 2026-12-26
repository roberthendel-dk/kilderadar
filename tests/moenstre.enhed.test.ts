import { describe, expect, it } from 'vitest'
import { afstem, erBredt, findMoenstre, findStigninger, uafhaengige, visEmne, type MFund, type Moenster } from '../src/faelles/moenstre'
import { optaelStatistik, type Talraekke } from '../src/faelles/sager'

let n = 0
const f = (x: Partial<MFund> = {}): MFund => { const id = x.id ?? ++n; return { id, platform: 'bluesky', afsenderId: 'a' + id, navn: 'N' + id, forum: null, tekst: 'Helt egen tekst nummer ' + 'abcdefgh'.repeat(1) + id + ' om ' + id * 7 + ' ting ' + id * 13, link: null, tid: `2026-12-26T${String(id % 24).padStart(2, '0')}:00:00Z`, sager: [], ...x } }
const L = 'Lukningen af skolen i Fensmark vækker vrede hos forældrene i byen'

describe('uafhængige afsendere', () => {
  it('tæller tre forskellige som tre', () => expect(uafhaengige([f(), f(), f()])).toEqual({ antal: 3, kopier: [] }))
  it('tæller tre genopslag af samme tekst som én', () => {
    const r = uafhaengige([f({ id: 1, tekst: L }), f({ id: 2, tekst: L + '!' }), f({ id: 3, tekst: 'RT: ' + L })]); expect(r.antal).toBe(1); expect(r.kopier.sort()).toEqual([2, 3])
  })
  it('tæller den samme afsender én gang, også på to platforme', () => expect(uafhaengige([f({ afsenderId: 'x' }), f({ afsenderId: 'x' }), f({ platform: 'facebook', afsenderId: null, navn: 'Eva Holm' }), f({ navn: 'eva holm' })]).antal).toBe(2))
  it('regner to slags opslag om den samme sag med egne ord som uafhængige', () => expect(uafhaengige([f({ tekst: 'Nu lukker skolen i Fensmark. Hvor skal børnene hen?' }), f({ tekst: 'Vi er mange i Fensmark, der er vrede over, at de vil lukke vores skole.' })]).antal).toBe(2))
  it('tæller det samme link uden egne ord én gang, men ikke med egne ord', () => {
    const link = 'https://eksempel.dk/a'
    expect(uafhaengige([f({ link, tekst: 'Se her' }), f({ link, tekst: 'Trist' })]).antal).toBe(1); expect(uafhaengige([f({ link }), f({ link })]).antal).toBe(2)
  })
  it('gætter ikke på, at ukendte afsendere i samme gruppe er forskellige', () => expect(uafhaengige([1, 2, 3].map(() => f({ afsenderId: null, navn: null, platform: 'facebook', forum: 'Os' }))).antal).toBe(1))
})

describe('forslag', () => {
  const l = [1, 2, 3, 4, 5, 6].map(id => f({ id }))
  it('kræver nok uafhængige og samler grupper om de samme opslag', () => {
    expect(findMoenstre([{ sted: 'Haslev', emne: 'skole*', fund: [1, 2] }], l, 3)).toEqual([])
    const r = findMoenstre([{ sted: 'Fensmark', emne: 'lukning*', fund: [1, 2, 3] }, { sted: 'Fensmark', emne: 'skole*', fund: [1, 2, 3, 4] }, { sted: 'Haslev', emne: 'skole*', fund: [4, 5, 6] }], l, 3)
    expect(r.map(x => [x.steder, x.emner, x.fund])).toEqual([[['Fensmark'], ['skole*', 'lukning*'], [4, 3, 2, 1]], [['Haslev'], ['skole*'], [6, 5, 4]]])
  })
  it('siger nej til tre kopier', () => expect(findMoenstre([{ sted: 'Fensmark', emne: 'skole*', fund: [11, 12, 13] }], [11, 12, 13].map(id => f({ id, tekst: L })), 3)).toEqual([]))
  const m = (fund: number[], uafhaengige = fund.length): Moenster => ({ steder: ['A'], emner: ['b'], fund, uafhaengige })
  it('vækker ikke et afvist forslag, før der er kommet markant mere til', () => {
    const g = { id: 7, fund: [1, 2, 3], uafhaengige: 3, tilstand: 'afvist' as const }
    expect(afstem([m([1, 2, 3])], [g], 3)).toEqual([]); expect(afstem([m([1, 2, 3, 4])], [g], 3)).toEqual([]); expect(afstem([m([1, 2, 3, 4, 5, 6])], [g], 3)[0].id).toBe(7)
  })
  it('melder nye opslag om en samlet sag og opretter ellers nyt', () => {
    const g = { id: 7, fund: [1, 2, 3], uafhaengige: 3, tilstand: 'samlet' as const }
    expect(afstem([m([1, 2, 3])], [g], 3)).toEqual([]); expect(afstem([m([2, 3, 4])], [g], 3)).toEqual([{ id: 7, m: m([4, 3, 2, 1], 3) }]); expect(afstem([m([8, 9, 10])], [g], 3)[0].id).toBe(null)
  })
  it('springer brede ord over', () => { const i = ['kommune', 'politiet', 'udvalget', 'skolebestyrelse*', 'byråd*']; expect(['kommune*', 'politi*', 'udvalg', 'byrådsmøde', 'skole*', 'borgermøde*'].map(e => erBredt(e, i))).toEqual([true, true, true, true, false, false]) })
  it('viser ordet, som det står', () => { expect(visEmne('afspærr*', ['Vejen er afspærret', 'AFSPÆRRET igen'])).toBe('afspærret'); expect(visEmne('lukker', [])).toBe('lukker') })
})

describe('stigning', () => {
  const x = { ord: 'Haslev', nu: 9, foer: 14, dage: 14, tidligere: false }
  it('er skjult de første 14 dage', () => { expect(findStigninger([{ ...x, dage: 13 }])).toEqual([]); expect(findStigninger([x])).toEqual([{ ord: 'Haslev', nu: 9, normalt: 1, slags: 'stigning' }]) })
  it('kræver mindst fem afsendere og tre gange det normale', () => expect(findStigninger([{ ...x, nu: 4 }, { ...x, foer: 56 }])).toEqual([]))
  it('ser et emne, der vender tilbage', () => expect(findStigninger([{ ...x, nu: 2, foer: 0, dage: 40, tidligere: true }, { ...x, nu: 2, foer: 0, dage: 40 }]).map(y => y.slags)).toEqual(['igen']))
})

it('statistik tæller efter dansk dag, og et brugt fund er aldrig irrelevant', () => {
  const t = (id: number, tid: string, y: Partial<Talraekke> = {}): Talraekke => ({ id, tid, manuel: false, status: 'ulaest', gemt: false, sag: false, ...y })
  const s = optaelStatistik(7, [t(1, '2026-12-25T23:30:00Z', { sag: true }), t(2, '2026-12-25T22:30:00Z', { status: 'irrelevant' }), t(3, '2026-12-20T10:00:00Z', { status: 'irrelevant', gemt: true }), t(4, '2026-12-19T10:00:00Z'), t(5, '2026-12-26T10:00:00Z', { manuel: true })],
    [{ id: 1, navn: 'Næstved' }, { id: 2, navn: 'Faxe' }], [{ fund: 1, profil: 1, ord: 'Fensmark' }, { fund: 1, profil: 1, ord: 'Glumsø' }, { fund: 2, profil: 1, ord: 'Fensmark' }, { fund: 4, profil: 2, ord: 'Haslev' }], ['2026-12-26T08:00:00Z'], new Date('2026-12-26T12:00:00Z'))
  expect(s).toMatchObject({ ialt: 3, brugt: 2, irrelevant: 1, ulaest: 0, egne: 1, historier: 1, profiler: [{ navn: 'Næstved', fund: 2, brugt: 1, irrelevant: 1 }] })
  expect(s.pr.map(p => p.fund)).toEqual([1, 0, 0, 0, 0, 1, 1]); expect(s.ord.map(o => o.navn)).toEqual(['Glumsø', 'Fensmark'].sort((a, b) => (a === 'Fensmark' ? -1 : 1)))
})
