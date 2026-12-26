import { describe, expect, it } from 'vitest'
import { laesLink } from '../src/faelles/link'
import { fremhaev, normaliser, titel } from '../src/faelles/tekst'
import { hilsen, naesteKl6, plusDage, visDato, visTid } from '../src/faelles/tid'

describe('tekst', () => {
  it('sidestiller skrivemåder', () => {
    expect(normaliser('Næstved')).toBe(normaliser('NAESTVED'))
    expect(normaliser('Skelskør å')).toBe('skelskoer aa')
    expect(normaliser('Café')).toBe('cafe')
  })
  const m = (t: string, o: string[]) => fremhaev(t, o).filter(d => d.m).map(d => d.t)
  it('fremhæver hele ord, stammer og fraser', () => {
    expect(m('Køb i København', ['køb'])).toEqual(['Køb'])
    expect(m('En lukningstruet skole', ['lukning*'])).toEqual(['lukningstruet'])
    expect(m('En lukningstruet skole', ['lukning'])).toEqual([])
    expect(m('Mød Faxe Kommune nu', ['faxe kommune'])).toEqual(['Faxe Kommune'])
    expect(m('NAESTVED og Næstved', ['næstved'])).toEqual(['NAESTVED', 'Næstved'])
  })
  it('bevarer teksten ordret', () => {
    const t = '<b>Hej</b> Faxe!\n\nTo  mellemrum 👋'
    expect(fremhaev(t, ['faxe', 'hej']).map(d => d.t).join('')).toBe(t)
  })
  it('opfinder aldrig en overskrift', () => {
    expect(titel({ overskrift: null, tekst: '\n Første linje\nAnden' })).toBe('Første linje')
    expect(titel({ overskrift: null, tekst: null })).toBe('Opslag uden tekst')
    const lang = 'Dette er første sætning. ' + 'ord '.repeat(60)
    expect(titel({ overskrift: null, tekst: lang })).toBe('Dette er første sætning.')
    expect(titel({ overskrift: null, tekst: 'ord '.repeat(60) }).length).toBeLessThan(112)
  })
})

describe('link', () => {
  it.each([
    ['https://www.facebook.com/groups/1/posts/2/?mibextid=abc&__cft__[0]=x', 'facebook', 'https://facebook.com/groups/1/posts/2'],
    ['m.facebook.com/story.php?story_fbid=1&id=2', 'facebook', 'https://facebook.com/story.php?story_fbid=1&id=2'],
    ['http://instagram.com/p/abc/?igsh=1', 'instagram', 'https://instagram.com/p/abc'],
    ['https://vm.tiktok.com/xyz', 'tiktok', 'https://vm.tiktok.com/xyz'],
    ['https://dk.linkedin.com/company/a', 'linkedin', 'https://dk.linkedin.com/company/a'],
    ['https://twitter.com/a/status/1?s=20', 'x', 'https://twitter.com/a/status/1?s=20'],
    ['https://youtu.be/abc?si=1', 'youtube', 'https://youtu.be/abc'],
    ['https://old.reddit.com/r/a', 'reddit', 'https://old.reddit.com/r/a'],
    ['https://bsky.app/profile/a/post/b', 'bluesky', 'https://bsky.app/profile/a/post/b'],
    ['https://debat.eksempel.dk/a?id=1&utm_source=x#top', 'web', 'https://debat.eksempel.dk/a?id=1'],
    ['https://netflix.com/a', 'web', 'https://netflix.com/a'],
    ['https://notfacebook.com/a', 'web', 'https://notfacebook.com/a'],
  ])('%s', (raa, platform, url) => expect(laesLink(raa)).toEqual({ url, platform }))
  it.each(['', 'vrøvl', 'javascript:alert(1)', 'data:text/html,x', 'ftp://a.dk', 'https://bruger:kode@a.dk', 'https://localhost'])('afviser %s', s => expect(() => laesLink(s)).toThrow())
})

describe('tid', () => {
  it('bruger dansk tid, også om sommeren', () => {
    expect(visTid('2026-07-01T05:31:00Z', new Date('2026-07-01T10:00:00Z'))).toBe('i dag 07.31')
    expect(visTid('2026-12-26T06:31:00Z', new Date('2026-12-26T10:00:00Z'))).toBe('i dag 07.31')
    // Kl. 23.30 UTC er næste dag i Danmark
    expect(visTid('2026-12-25T23:30:00Z', new Date('2026-12-26T10:00:00Z'))).toBe('i dag 00.30')
  })
  it('finder næste kl. 6, også når uret stilles', () => {
    const n = (t: string) => new Date(naesteKl6(Date.parse(t))).toISOString().slice(0, 16)
    expect([n('2026-12-26T04:59:00Z'), n('2026-12-26T05:00:00Z'), n('2026-07-01T10:00:00Z'), n('2027-03-27T12:00:00Z'), n('2027-10-30T12:00:00Z')]).toEqual(['2026-12-26T05:00', '2026-12-27T05:00', '2026-07-02T04:00', '2027-03-28T04:00', '2027-10-31T05:00'])
  })
  it('regner rigtigt hen over skift til sommertid', () => {
    expect(plusDage('2027-03-28', 1)).toBe('2027-03-29')
    expect(plusDage('2026-10-25', -1)).toBe('2026-10-24')
    expect(visTid('2027-03-28T01:30:00Z', new Date('2027-03-28T10:00:00Z'))).toBe('i dag 03.30')
  })
  it('viser datoer og hilsen', () => {
    const nu = new Date('2026-12-26T10:00:00Z')
    expect(visDato('2026-12-27', nu)).toBe('i morgen')
    expect(visDato('2027-01-04', nu)).toMatch(/4\. jan\. 2027/)
    expect(hilsen(new Date('2026-12-26T06:00:00Z'))).toBe('Godmorgen')
  })
})
