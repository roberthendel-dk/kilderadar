import { env } from 'cloudflare:test'
import { it, expect } from 'vitest'
import { MIGRERINGER, migrer } from '../src/worker/skema'
it('fase 2-database opgraderes med data', async () => {
  const db = (env as any).DB as D1Database
  const t = (await db.prepare(`SELECT name FROM sqlite_master WHERE type='table'`).all()).results
  expect(t.filter((x: any) => x.name === 'fund')).toEqual([])
  await db.batch([db.prepare('CREATE TABLE skemaversion(version INTEGER PRIMARY KEY,koert TEXT NOT NULL)'), db.prepare(`INSERT INTO skemaversion VALUES(1,'x'),(2,'x')`), ...MIGRERINGER.slice(0, 2).flat().map(s => db.prepare(s))])
  await db.prepare(`INSERT INTO fund(platform_id,ekstern_id,url,tekst,soegetekst,registreret,manuel) VALUES('facebook','a','https://facebook.com/a','Lukning af skolen i Fensmark','lukning af skolen i fensmark','2026-12-26T00:00:00Z',1)`).run()
  await db.prepare(`INSERT INTO personer(navn) VALUES('Test Testesen')`).run()
  await migrer(db)
  expect(await db.prepare('SELECT max(version) v FROM skemaversion').first('v')).toBe(MIGRERINGER.length)
  expect(await db.prepare('SELECT min(interval_min) n FROM soegeprofiler').first('n')).toBe(60)
  expect(await db.prepare('SELECT tekst FROM fund').first('tekst')).toBe('Lukning af skolen i Fensmark')
  expect(await db.prepare('SELECT count(*) n FROM soegeprofiler').first('n')).toBe(6)
  expect(await db.prepare('SELECT navn FROM personer').first('navn')).toBe('Test Testesen')
})
