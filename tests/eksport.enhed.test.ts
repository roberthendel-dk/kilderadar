import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { kunSag, lavArk, tilCsv, tilExcel, tilJson } from '../src/faelles/eksport'
import type { Eksport } from '../src/faelles/typer'

const f = (id: number, x: Partial<Eksport['fund'][number]> = {}): Eksport['fund'][number] => ({ id, platform: 'Bluesky', url: 'https://bsky.app/' + id, registreret: '2026-12-26T13:05:00.000Z', offentliggjort: null, overskrift: null, tekst: null, afsender: null, forum: null, status: 'research', gemt: true, opfoelgning: '2026-12-31', relevans: 70, tags: ['æble', 'ø'], profiler: ['Næstved'], sager: [], ...x })
const E: Eksport = {
  fund: [f(1, { sager: [9] }), f(2, { tekst: '=HYPERLINK("https://ond.dk";"klik")', overskrift: '+45 12 34', platform: 'Facebook', url: 'https://facebook.com/a?b=1&c=2' })],
  noter: [{ fund: 1, sag: null, tekst: 'Ring; "nu"\nog så <igen> & igen', oprettet: '2026-07-01T10:00:00.000Z' }, { fund: null, sag: 9, tekst: '@sag', oprettet: '2026-07-01T10:00:00.000Z' }, { fund: 77, sag: null, tekst: 'uden fund', oprettet: '2026-07-01T10:00:00.000Z' }],
  sager: [{ id: 9, titel: 'Skolen', status: 'artikelide', opfoelgning: null, oprettet: '2026-07-01T10:00:00.000Z' }], kontakter: [{ fund: null, sag: 9, navn: 'Eva Ærø', rolle: null, telefon: '+45 12', mail: null }],
}
describe('CSV', () => {
  const c = tilCsv(lavArk(E)[0])
  it('har BOM, semikolon, dansk tid og æøå', () => { expect(c.startsWith('\ufeffRegistreret;Platform;Link')).toBe(true); expect(c).toContain('2026-12-26 14:05;Bluesky'); expect(c).toContain('æble, ø') })
  it('gør formler ufarlige og sætter citationstegn rigtigt', () => { expect(c).toContain(`"'=HYPERLINK(""https://ond.dk"";""klik"")"`); expect(c).toContain(`'+45 12 34`); expect(c).toContain('"Ring; ""nu""\nog så <igen> & igen"') })
})
it('udelader noter til fund, der ikke er valgt', () => expect(lavArk(E)[1].raekker.map(r => r[1])).toEqual(['Ring; "nu"\nog så <igen> & igen', '@sag']))
it('kan nøjes med én sag', () => { const s = kunSag(E, 9); expect([s.fund.length, s.noter.length, s.sager.length, s.kontakter.length]).toEqual([1, 2, 1, 1]) })
it('JSON kan læses igen', () => expect(JSON.parse(tilJson(E))).toMatchObject({ kilde: 'Kilderadar', fund: E.fund, noter: E.noter }))
it('Excel-filen er en gyldig zip, og ingen celle er en formel', () => {
  const sti = join(mkdtempSync(join(tmpdir(), 'kr-')), 'a.xlsx'), b = tilExcel(lavArk(E)); writeFileSync(sti, b)
  const t = new TextDecoder().decode(b); expect(t).not.toContain('<f>'); expect(t.match(/<hyperlink ref="C\d" r:id/g)).toHaveLength(2); expect(t.match(/relationships\/hyperlink"/g)).toHaveLength(3); expect(t).toContain('&lt;igen&gt; &amp; igen'); expect(t).toContain('b=1&amp;c=2'); expect(t).toContain(`<v>${46382 + 14 / 24 + 5 / 1440}`.slice(0, 12))
  expect(() => execFileSync('unzip', ['-tq', sti])).not.toThrow()
})
