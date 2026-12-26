const TZ = 'Europe/Copenhagen'
const dagF = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ })
const klF = new Intl.DateTimeFormat('da-DK', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
const kortF = new Intl.DateTimeFormat('da-DK', { timeZone: TZ, day: 'numeric', month: 'short' })
const aarF = new Intl.DateTimeFormat('da-DK', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' })

/** Dansk kalenderdag som ÅÅÅÅ-MM-DD */
export const dag = (d: Date) => dagF.format(d)
export const plusDage = (iso: string, n: number) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10)

export function visTid(iso: string | null, nu = new Date()): string {
  if (!iso) return 'Tidspunkt ukendt'
  const d = new Date(iso)
  if (isNaN(+d)) return 'Tidspunkt ukendt'
  const [a, b] = [dag(d), dag(nu)], kl = klF.format(d).replace(':', '.')
  if (a === b) return `i dag ${kl}`
  if (a === plusDage(b, -1)) return `i går ${kl}`
  return `${(a.slice(0, 4) === b.slice(0, 4) ? kortF : aarF).format(d)} ${kl}`
}
export function visDato(iso: string, nu = new Date()): string {
  const i = dag(nu)
  if (iso === i) return 'i dag'
  if (iso === plusDage(i, 1)) return 'i morgen'
  if (iso === plusDage(i, -1)) return 'i går'
  return (iso.slice(0, 4) === i.slice(0, 4) ? kortF : aarF).format(new Date(iso + 'T12:00:00Z'))
}
export function hilsen(nu = new Date()): string {
  const t = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(nu))
  return t < 5 ? 'Godnat' : t < 10 ? 'Godmorgen' : t < 12 ? 'God formiddag' : t < 18 ? 'God eftermiddag' : 'Godaften'
}

/** Det UTC-tidspunkt, hvor en dansk dag begynder. Virker også på dage med skift til sommertid */
export function dagStart(iso: string): string {
  const nat = Date.parse(iso + 'T00:00:00Z')
  for (const t of [2, 1, 0]) if (dag(new Date(nat - t * 36e5)) === iso) return new Date(nat - t * 36e5).toISOString()
  return new Date(nat).toISOString()
}
/** Næste gang klokken er seks om morgenen i Danmark, også på dage med skift til sommertid */
export function naesteKl6(nu: number): number {
  const kl6 = (iso: string) => { const n = Date.parse(iso + 'T06:00:00Z'); return klF.format(n - 72e5).startsWith('06') ? n - 72e5 : n - 36e5 }
  const i = dag(new Date(nu)), t = kl6(i)
  return t > nu ? t : kl6(plusDage(i, 1))
}
export const dageMellem = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5)
