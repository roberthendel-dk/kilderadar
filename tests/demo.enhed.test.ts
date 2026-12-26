import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { sletDemo, startDemo } from '../src/web/lager/demo'
import { lavDemo } from '../src/web/lager/demodata'

const net = vi.fn(() => { throw new Error('Demoen må ikke bruge nettet') })
beforeEach(() => { vi.stubGlobal('fetch', net); net.mockClear() })
afterEach(sletDemo)

it('scorens forklaring går op og holder sig mellem 0 og 100', () => {
  for (const f of lavDemo().fund) if (f.forklaring) {
    expect(f.score).toBe(f.forklaring.reduce((s, g) => s + g.point, 0))
    expect(f.score).toBeLessThanOrEqual(100)
  }
})
it('gemmer i browseren, kalder aldrig serveren og slettes helt', async () => {
  let l = await startDemo()
  const antal = (await l.fund({ visning: 'alle', filter: 'alle' })).fund.length
  const id = await l.tilfoej({ url: 'https://facebook.com/groups/1/posts/9', tekst: 'Hej' })
  await l.nyNote({ fund: id }, 'min note')
  l = await startDemo()
  expect((await l.et(id)).noter[0].tekst).toBe('min note')
  await sletDemo()
  l = await startDemo()
  expect((await l.fund({ visning: 'alle', filter: 'alle' })).fund.length).toBe(antal)
  await expect(l.et(id)).rejects.toThrow()
  expect(net).not.toHaveBeenCalled()
})
it('kan fortryde', async () => {
  const l = await startDemo(), f = (await l.fund({ visning: 'alle', filter: 'ulaeste' })).fund
  const foer = await l.aendr(f.map(x => x.id), { status: 'irrelevant', gemt: true })
  expect((await l.fund({ visning: 'alle', filter: 'ulaeste' })).fund).toHaveLength(0)
  await l.gendan(foer)
  expect((await l.fund({ visning: 'alle', filter: 'ulaeste' })).fund.map(x => x.id)).toEqual(f.map(x => x.id))
})
it('har en runde, personer og egne platforme', async () => {
  let l = await startDemo(); const k = (await l.kilder()).kilder.find(k => !k.idag)!
  const g = await l.gennemgaa(k.id, 'gennemgaaet'); l = await startDemo()
  expect((await l.kilder()).kilder.find(x => x.id === k.id)!.idag).toBe('gennemgaaet')
  await l.fortrydGennemgang(g.id, g.foer); expect((await l.kilder()).kilder.find(x => x.id === k.id)).toEqual(k)
  const p = (await l.personer())[0]; await l.retPerson(p.id, { navn: 'Ny', profiler: [...p.profiler.map(x => x.url), 'https://x.com/a'] })
  expect((await l.personer()).find(x => x.navn === 'Ny')!.profiler).toHaveLength(p.profiler.length + 1)
  const id = await l.nyPlatform({ navn: 'Threads', vaert: 'threads.com' }); await l.tilfoej({ url: 'https://threads.com/a' })
  await expect(l.sletPlatform(id)).rejects.toThrow(); expect(net).not.toHaveBeenCalled()
})
it('foreslår en historie, som kan samles i en sag', async () => {
  let l = await startDemo(); const { forslag, sager } = await l.sager()
  expect(forslag).toHaveLength(1); expect(sager).toHaveLength(2)
  const [f] = forslag; expect([f.steder[0], f.fund.length, f.uafhaengige, f.kopier.length]).toEqual(['Fensmark', 4, 3, 1]); expect((await l.overblik()).forslag).toBe(1)
  const id = await l.nySag({ titel: 'Børnehuset', ider: f.fund.map(x => x.id), forslag: f.id }); await l.nyNote({ sag: id }, 'n'); await l.nyKontakt({ sag: id }, { navn: 'K' })
  l = await startDemo(); await l.moenstre(); expect((await l.sager()).forslag).toEqual([])
  const d = await l.sag(id); expect([d.fund.length, d.noter.length, d.kontakter.length, d.sag.antalNoter]).toEqual([4, 1, 1, 1])
  await l.sletSag(id); await expect(l.sag(id)).rejects.toThrow(); expect((await l.et(f.fund[0].id)).fund.sager).toEqual([]); expect((await l.statistik(14)).ialt).toBeGreaterThan(5)
})
