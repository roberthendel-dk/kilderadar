/** Små bogstaver og ens skrivemåde for æ/ae, ø/oe og å/aa */
export const normaliser = (s: string) =>
  s.toLowerCase().normalize('NFC').replaceAll('æ', 'ae').replaceAll('ø', 'oe').replaceAll('å', 'aa')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Opslagets egen overskrift eller første linje. Der opfindes aldrig noget. */
export function titel(f: { overskrift: string | null; tekst: string | null; slettet?: string | null }): string {
  if (f.overskrift) return f.overskrift
  if (f.slettet) return 'Opslaget er slettet hos kilden'
  const linje = (f.tekst ?? '').split('\n').map(l => l.trim()).find(Boolean)
  if (!linje) return 'Opslag uden tekst'
  if (linje.length <= 110) return linje
  const saetning = linje.match(/^.{20,110}?[.!?](?=\s)/)?.[0]
  return saetning ?? linje.slice(0, 105).replace(/\s+\S*$/, '') + ' …'
}

/** Deler teksten op, så matchende ord kan fremhæves uden HTML */
export function fremhaev(tekst: string, ord: string[]): { t: string; m: boolean }[] {
  const soeg = [...new Set(ord.map(o => normaliser(o.replace(/\*$/, ''))).filter(Boolean))]
  if (!soeg.length) return [{ t: tekst, m: false }]
  const ud: { t: string; m: boolean }[] = []
  const skub = (t: string, m: boolean) => { const s = ud.at(-1); if (s && s.m === m) s.t += t; else ud.push({ t, m }) }
  const dele = tekst.split(/([\p{L}\p{N}]+)/u)
  for (let i = 0; i < dele.length; i++) {
    if (i % 2 === 0) { if (dele[i]) skub(dele[i], false); continue }
    // Fraser: prøv så mange ord som frasen har
    let laengde = 0
    for (const s of soeg) {
      const n = s.split(/\s+/).length
      const kandidat = normaliser(dele.slice(i, i + n * 2 - 1).join('')).replace(/\s+/g, ' ')
      const stamme = ord.some(o => o.endsWith('*') && normaliser(o.slice(0, -1)) === s)
      if (kandidat === s || kandidat === s + 's' || (stamme && kandidat.startsWith(s))) laengde = Math.max(laengde, n * 2 - 1)
    }
    if (laengde) { skub(dele.slice(i, i + laengde).join(''), true); i += laengde - 1 } else skub(dele[i], false)
  }
  return ud
}
