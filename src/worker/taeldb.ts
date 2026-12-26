/** Tæller læste og skrevne rækker, så forbruget kan holdes under gratisgrænsen */
export interface Forbrug { laest: number; skrevet: number; kald: number }
export function taelDb(db: D1Database): { db: D1Database; f: Forbrug } {
  const f: Forbrug = { laest: 0, skrevet: 0, kald: 0 }
  const tael = <T extends { meta?: any }>(r: T): T => { f.laest += r.meta?.rows_read ?? 0; f.skrevet += r.meta?.rows_written ?? 0; return r }
  const aegte = Symbol()
  const pak = (s: D1PreparedStatement): any => ({
    [aegte]: s, bind: (...v: unknown[]) => pak(s.bind(...v)), all: async () => tael(await s.all()), run: async () => tael(await s.run()),
    first: async (k?: string) => { const r = tael(await s.all<any>()).results[0]; return r === undefined ? null : k ? r[k] ?? null : r },
  })
  return { f, db: { prepare: (q: string) => pak(db.prepare(q)), batch: async (l: any[]) => (await db.batch(l.map(x => x[aegte]))).map(tael), exec: (q: string) => db.exec(q) } as unknown as D1Database }
}
export const GRAENSER = { laest: 5_000_000, skrevet: 100_000, worker: 100_000 }
const dagUtc = (nu = new Date()) => nu.toISOString().slice(0, 10)

export async function bogfoer(db: D1Database, f: Forbrug, worker = 1) {
  // Selve bogføringen koster også: fire rækker
  const l = Object.entries({ laest: f.laest, skrevet: f.skrevet + 4, bluesky: f.kald, worker }).filter(([, n]) => n > 0)
  await db.prepare(`INSERT INTO kvoteforbrug(dag,ressource,antal) SELECT ?1,key,value FROM json_each(?2) WHERE true ON CONFLICT DO UPDATE SET antal=antal+excluded.antal`).bind(dagUtc(), JSON.stringify(Object.fromEntries(l))).run()
}
export async function hentForbrug(db: D1Database): Promise<Record<string, number>> {
  const r = await db.prepare('SELECT ressource,antal FROM kvoteforbrug WHERE dag=?').bind(dagUtc()).all<{ ressource: string; antal: number }>()
  return Object.fromEntries(r.results.map(x => [x.ressource, x.antal]))
}
/** Højeste andel af en daglig grænse, 0 til 1 */
export const andel = (f: Record<string, number>) => Math.max((f.laest ?? 0) / GRAENSER.laest, (f.skrevet ?? 0) / GRAENSER.skrevet, (f.worker ?? 0) / GRAENSER.worker)
