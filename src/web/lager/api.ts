import { Brugerfejl, type Spoergsmaal } from '../../faelles/typer'
import type { Lager } from './lager'

export const vedLogud = { kald: () => {} }

export async function kald<T>(metode: string, sti: string, data?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch('/api/' + sti, {
      method: metode, credentials: 'same-origin', signal: AbortSignal.timeout(sti.startsWith('kopi') ? 60000 : 20000),
      headers: metode === 'GET' ? {} : { 'X-Kilderadar': '1', 'Content-Type': 'application/json' },
      body: metode === 'GET' ? undefined : typeof data === 'string' ? data : JSON.stringify(data ?? {}),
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
  nyNote: (ejer, tekst) => kald('POST', 'noter', { ...ejer, tekst }),
  retNote: (id, tekst) => kald('PUT', 'noter/' + id, { tekst }),
  sletNote: id => kald('DELETE', 'noter/' + id),
  tags: (fund, tags) => kald('PUT', 'tags/' + fund, { tags }),
  kilder: () => kald('GET', 'kilder'),
  nyeKilder: kilder => kald('POST', 'kilder', { kilder }),
  retKilde: (id, k) => kald('PUT', 'kilder/' + id, k),
  sletKilde: id => kald('DELETE', 'kilder/' + id),
  gennemgaa: (id, resultat) => kald('POST', 'gennemgang/' + id, { resultat }),
  fortrydGennemgang: (id, foer) => kald('DELETE', 'gennemgang/' + id, { foer }),
  nyPlatform: async p => (await kald<{ id: string }>('POST', 'platforme', p)).id,
  retPlatform: (id, p) => kald('PUT', 'platforme/' + id, p),
  sletPlatform: id => kald('DELETE', 'platforme/' + id),
  personer: () => kald('GET', 'personer'),
  nyePersoner: personer => kald('POST', 'personer', { personer }),
  retPerson: (id, p) => kald('PUT', 'personer/' + id, p),
  sletPerson: id => kald('DELETE', 'personer/' + id),
  slet: ider => kald('DELETE', 'fund', { ider }),
  profiler: () => kald('GET', 'profiler'),
  gemProfil: (id, p) => (id === null ? kald('POST', 'profiler', p) : kald('PUT', 'profiler/' + id, p)),
  sletProfil: id => kald('DELETE', 'profiler/' + id),
  proeve: () => kald('GET', 'proeve'),
  relevans: () => kald('GET', 'relevans'),
  gemRelevans: r => kald('PUT', 'relevans', r),
  omregn: async () => (await kald<{ tilbage: number }>('POST', 'omregn')).tilbage,
  integration: () => kald('GET', 'integration'),
  gemIntegration: i => kald('PUT', 'integration', i),
  testBluesky: () => kald('POST', 'integration/test'),
  startScan: () => kald('POST', 'scan'),
  scanTrin: () => kald('POST', 'scan/trin'),
  ignorer: fund => kald('POST', 'ignorer/' + fund),
  fjernIgnorer: id => kald('DELETE', 'ignorer/' + id),
  sager: () => kald('GET', 'sager'),
  sag: id => kald('GET', 'sager/' + id),
  nySag: async s => (await kald<{ id: number }>('POST', 'sager', s)).id,
  retSag: (id, s) => kald('PUT', 'sager/' + id, s),
  sletSag: id => kald('DELETE', 'sager/' + id),
  laegISag: (id, ider, forslag) => kald('POST', 'sagfund/' + id, { ider, forslag }),
  tagUdAfSag: (id, ider) => kald('DELETE', 'sagfund/' + id, { ider }),
  saetForslag: (id, tilstand) => kald('PUT', 'forslag/' + id, { tilstand }),
  gemGraenser: g => kald('PUT', 'graenser', g),
  moenstre: () => kald('POST', 'moenstre'),
  nyKontakt: (ejer, k) => kald('POST', 'kontakter', { ...ejer, ...k }),
  retKontakt: (id, k) => kald('PUT', 'kontakter/' + id, k),
  sletKontakt: id => kald('DELETE', 'kontakter/' + id),
  statistik: dage => kald('GET', 'statistik?dage=' + dage),
  eksport: alt => kald('GET', 'eksport' + (alt ? '?alt=1' : '')),
  kopi: async () => JSON.stringify(await kald('GET', 'kopi')),
  kopiTaget: () => kald('POST', 'kopi/taget'),
  laegKopiInd: (maade, data) => kald('POST', 'kopi/' + maade, data),
  indstillinger: () => kald('GET', 'indstillinger'),
  gemIndstillinger: i => kald('PUT', 'indstillinger', i),
}
