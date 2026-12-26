import { Brugerfejl, type Spoergsmaal } from '../../faelles/typer'
import type { Lager } from './lager'

export const vedLogud = { kald: () => {} }

export async function kald<T>(metode: string, sti: string, data?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch('/api/' + sti, {
      method: metode, credentials: 'same-origin', signal: AbortSignal.timeout(20000),
      headers: metode === 'GET' ? {} : { 'X-Kilderadar': '1', 'Content-Type': 'application/json' },
      body: metode === 'GET' ? undefined : JSON.stringify(data ?? {}),
    })
  } catch { throw new Brugerfejl('Der er ikke forbindelse til Kilderadar. Tjek dit net, og prøv igen.', 'net') }
  const j: any = await r.json().catch(() => null)
  if (r.ok && j !== null) return j
  if (r.status === 401 && j?.kode === 'ude') vedLogud.kald()
  throw new Brugerfejl(j?.fejl ?? 'Serveren svarede ikke, som den skulle. Prøv igen om lidt.', j?.kode, r.status, j?.data)
}

const q = (s: Spoergsmaal) => {
  const p = new URLSearchParams({ visning: s.visning, filter: s.filter })
  if (s.profil) p.set('profil', String(s.profil))
  if (s.q) p.set('q', s.q)
  if (s.fra) p.set('fra', s.fra)
  return p
}

export const apiLager: Lager = {
  demo: false,
  besoeg: () => kald('POST', 'besoeg'),
  overblik: () => kald('GET', 'overblik'),
  fund: s => kald('GET', 'fund?' + q(s)),
  et: id => kald('GET', 'fund/' + id),
  aendr: (ider, aendring) => kald('PATCH', 'fund', { ider, aendring }),
  gendan: foer => kald('POST', 'fund/gendan', { foer }),
  alleLaest: s => kald('POST', 'fund/laest?' + q(s)),
  tilfoej: async n => (await kald<{ id: number }>('POST', 'fund', n)).id,
  nyNote: (fund, tekst) => kald('POST', 'noter', { fund, tekst }),
  retNote: (id, tekst) => kald('PUT', 'noter/' + id, { tekst }),
  sletNote: id => kald('DELETE', 'noter/' + id),
  tags: (fund, tags) => kald('PUT', 'tags/' + fund, { tags }),
  indstillinger: () => kald('GET', 'indstillinger'),
  gemIndstillinger: i => kald('PUT', 'indstillinger', i),
}
