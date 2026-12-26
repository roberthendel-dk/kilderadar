import { describe, expect, it } from 'vitest'
import { erHoej, goerKlar, laesOrd, rundetid, soegeplan, visOrd, vurder, type Vurderes } from '../src/faelles/regler'
import { STANDARDINSTITUTION, STANDARDPROFILER, STANDARDSIGNAL, STANDARDVAEGTE } from '../src/faelles/standard'
import type { Ord, Personregel, ProfilFuld, Regelsaet } from '../src/faelles/typer'

const nu = new Date('2026-12-26T12:00:00Z')
const R: Regelsaet = { profiler: STANDARDPROFILER, personer: [], signal: STANDARDSIGNAL, institution: STANDARDINSTITUTION, vaegte: STANDARDVAEGTE, normalSvar: 2 }
const v = (tekst: string, x: Partial<Vurderes> = {}, r: Partial<Regelsaet> = {}) => vurder(goerKlar({ ...R, ...r }), { tekst, tid: '2026-12-26T11:00:00Z', svar: 0, reaktioner: 0, delinger: 0, manuel: false, ...x }, nu)
const profiler = (t: string, x = {}, r = {}) => [...new Set(v(t, x, r).match.map(m => m.profil))].sort()
const o = (rolle: Ord['rolle'], ...l: string[]): Ord[] => l.map(x => ({ ...laesOrd(x)!, rolle }))
const p = (x: Partial<ProfilFuld>): ProfilFuld => ({ id: 9, navn: 'T', farve: '#000000', aktiv: true, erSted: false, stederFra: [], sprog: 'alle', interval: 15, ord: [], ...x })
const en = (ord: Ord[], x = {}) => ({ profiler: [p({ ord, ...x })] })

describe('ord', () => {
  it('læser hele ord, stammer og fraser', () => {
    expect(['Faxe', ' lukning* ', '"Faxe Ladeplads"', 'Holme-Olstrup'].map(x => laesOrd(x))).toEqual([{ ord: 'Faxe', match: 'helt_ord' }, { ord: 'lukning', match: 'starter_med' }, { ord: 'Faxe Ladeplads', match: 'frase' }, { ord: 'Holme-Olstrup', match: 'helt_ord' }])
    expect([laesOrd('*'), laesOrd('  '), laesOrd('!!')]).toEqual([null, null, null]); expect(visOrd(laesOrd('lukning*')!)).toBe('lukning*')
  })
  it('rammer hele ord, bøjninger og ejefald', () => {
    const r = (ord: string, t: string) => profiler(t, {}, en(o('mindst_et', ord))).length > 0
    expect([r('køb', 'Vi bor i København'), r('køb', 'Godt køb!'), r('lukning*', 'lukningstruet skole'), r('lukning', 'lukningstruet')]).toEqual([false, true, true, false])
    expect([r('Næstved', 'Næstveds borgmester'), r('næstved', 'NAESTVED!'), r('Næstved', '#næstved')]).toEqual([true, true, true])
    expect([r('Faxe Ladeplads', 'I Faxe Ladeplads.'), r('Faxe Ladeplads', 'Ladeplads ved Faxe'), r('Holme-Olstrup', 'i Holme Olstrup')]).toEqual([true, false, true])
  })
  it('kender undtagelser', () => {
    const u = en([{ ...laesOrd('protest*')!, rolle: 'mindst_et', undtagelser: ['protestant'] }])
    expect([profiler('Den protestantiske kirke', {}, u), profiler('Protester foran rådhuset', {}, u), profiler('protestanter til protest', {}, u)]).toEqual([[], [9], [9]])
  })
})

describe('profiler', () => {
  it('kræver støtte til flertydige stednavne', () => {
    expect(profiler('Sikke en kamp i Næstved i aftes!')).toEqual([])
    expect(profiler('Nytårskoncert i Næstved')).toEqual([6]) // emnet er støtte i sin egen profil
    expect(profiler('Næstved Kommune svarer ikke')).toEqual([1, 3])
    expect(profiler('En iskold Faxe Kondi i kommunen')).toEqual([])
    expect(profiler('Fensmark er smuk i dag')).toEqual([1])
    expect(profiler('Skimmelsvamp i Næstved')).toEqual([1]) // et signalord er støtte
    expect(profiler('Turen går til Dalby og Haslev')).toEqual([2])
  })
  it('tager kun emner med, når stedet passer', () => {
    expect(profiler('Stor koncert i Aarhus')).toEqual([]); expect(profiler('Stor koncert i Haslev')).toEqual([2, 6])
    expect(profiler('Cykel til salg i Glumsø')).toEqual([])
  })
  it('kombinerer to lister og eksklusioner', () => {
    const r = en([...o('mindst_et', 'bro*'), ...o('ogsaa', 'lukket', 'spærret'), ...o('ikke', 'spil')])
    expect([profiler('Broen er lukket', {}, r), profiler('Broen er flot', {}, r), profiler('Broen er lukket i mit spil', {}, r)]).toEqual([[9], [], []])
  })
  it('springer fremmede sprog over, men ikke forkert mærkede danske', () => {
    expect([profiler('Fensmark', { sprog: ['sv'] }), profiler('Fensmark', { sprog: ['en'] }), profiler('Fensmark', { sprog: [] }), profiler('Fensmark', { sprog: ['sv', 'da'] })]).toEqual([[], [1], [1], [1]])
  })
  it('ignorerer profiler, der er slået fra', () => expect(profiler('Fensmark', {}, { profiler: STANDARDPROFILER.map(x => ({ ...x, aktiv: false })) })).toEqual([]))
})

describe('personer', () => {
  const pe = (x: Partial<Personregel>): Personregel => ({ id: 5, navn: 'Eksempel Hansen', navneformer: [], flertydigt: false, aktiv: true, kommune: 'Faxe', parti: 'Prøvelisten', ...x })
  const r = (t: string, x = {}) => v(t, {}, { personer: [pe(x)] }).personer
  it('kræver hele navnet og støtte, når det er flertydigt', () => {
    expect([r('Hansen sagde det'), r('Eksempel Hansens forslag'), r('Eksempel Hansen', { aktiv: false })]).toEqual([[], [5], []])
    expect([r('Eksempel Hansen vandt i lotto', { flertydigt: true }), r('Eksempel Hansen (Prøvelisten)', { flertydigt: true }), r('Eksempel Hansen i byrådet', { flertydigt: true })]).toEqual([[], [5], [5]])
    expect(r('E. Hansen mener', { navneformer: ['E. Hansen'] })).toEqual([5])
  })
})

describe('score', () => {
  it('går op i forklaringen og holder sig mellem 0 og 100', () => {
    for (const t of ['', 'x', 'Lukning og protest i Fensmark. Kommunen, byrådet og politiet til koncert', 'Fensmark'])
      for (const manuel of [true, false]) for (const w of [STANDARDVAEGTE, { sted: 7, signal: 3, person: 3, aktivitet: 1, ord: 1, alder: 1 }, { sted: 0, signal: 1, person: 0, aktivitet: 0, ord: 0, alder: 0 }]) {
        const x = v(t, { manuel, svar: 500, reaktioner: 900, delinger: 90 }, { vaegte: w }); if (!t) { expect(x.score).toBe(null); continue }
        expect(x.score).toBe(x.forklaring.reduce((s, g) => s + g.point, 0)); expect(x.score).toBeGreaterThanOrEqual(0); expect(x.score).toBeLessThanOrEqual(100)
      }
  })
  it('viser ordet, som det står i opslaget', () => expect(v('Lukningen af skolen i Fensmark').forklaring[1].tekst).toBe('Signalord: lukningen'))
  it('falder med alderen', () => expect(v('Fensmark', { tid: '2026-12-20T00:00:00Z' }).score!).toBeLessThan(v('Fensmark').score!))
  it('kalder kun aktivitet høj, når det normale er kendt', () => expect([erHoej(50, null), erHoej(9, 1), erHoej(10, 1), erHoej(30, 10), erHoej(40, 10)]).toEqual([false, false, true, false, true]))
})

describe('søgeplan', () => {
  it('søger ens ord én gang, og emneprofiler koster ikke ekstra', () => {
    const s = soegeplan(R), kun = soegeplan({ ...R, profiler: STANDARDPROFILER.slice(0, 2) })
    expect(s).toEqual(kun); expect(new Set(s.map(x => x.ord.toLowerCase())).size).toBe(s.length); expect(rundetid(s)).toBe(60)
  })
  it('søger aldrig oftere end én gang i timen', () => expect(soegeplan({ ...R, profiler: [p({ erSted: true, interval: 15, ord: STANDARDPROFILER[0].ord })] }).every(x => x.minutter === 60)).toBe(true))
  it('strækker rundetiden, når der er for mange ord', () => {
    const l = (n: number, m = 15) => Array.from({ length: n }, () => ({ minutter: m }))
    expect([rundetid([]), rundetid(l(45)), rundetid(l(60)), rundetid(l(45, 60))]).toEqual([0, 15, 20, 60])
  })
})
