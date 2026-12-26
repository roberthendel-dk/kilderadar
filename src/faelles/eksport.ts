import { STATUSNAVN, type Eksport } from './typer'
import { titel } from './tekst'

const DK = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Copenhagen', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
/** Dansk tid som 2026-12-26 14:05. Læses ens af Excel, Numbers og Google Sheets */
export const tidspunkt = (s: string | null) => (s ? DK.format(new Date(s)) : null)

type Celle = string | number | null
export interface Ark { navn: string; /** t er tekst, l er link, d er tidspunkt, i er dato, n er tal */ kolonner: [string, 't' | 'l' | 'd' | 'i' | 'n', number][]; raekker: Celle[][] }

/** Kun det, der hører til én sag */
export function kunSag(e: Eksport, id: number): Eksport {
  const fund = e.fund.filter(f => f.sager.includes(id)), med = new Set(fund.map(f => f.id)), hoerer = (x: { fund: number | null; sag: number | null }) => x.sag === id || (x.fund !== null && med.has(x.fund))
  return { fund, noter: e.noter.filter(hoerer), sager: e.sager.filter(s => s.id === id), kontakter: e.kontakter.filter(hoerer) }
}

export function lavArk(e: Eksport): Ark[] {
  const f = new Map(e.fund.map(x => [x.id, x])), s = new Map(e.sager.map(x => [x.id, x]))
  const navn = (x: Eksport['fund'][number]) => (x.overskrift || x.tekst ? titel(x) : `Opslag på ${x.platform}`)
  const om = (x: { fund: number | null; sag: number | null }): Celle[] => { const a = x.fund === null ? null : f.get(x.fund); return a ? ['Fund', navn(a), a.url] : ['Sag', s.get(x.sag ?? 0)?.titel ?? null, null] }
  const noter = new Map<number, string[]>()
  for (const n of e.noter) if (n.fund !== null) noter.set(n.fund, [...(noter.get(n.fund) ?? []), n.tekst])
  // Noter og kontakter til fund, som ikke er valgt med, udelades
  const med = (x: { fund: number | null; sag: number | null }) => x.fund === null || f.has(x.fund)
  return [
    { navn: 'Fund', kolonner: [['Registreret', 'd', 17], ['Platform', 't', 14], ['Link', 'l', 44], ['Status', 't', 16], ['Bogmærke', 't', 11], ['Følg op', 'i', 12], ['Noter', 't', 50], ['Emneord', 't', 24], ['Sager', 't', 28], ['Søgeprofiler', 't', 28], ['Relevans', 'n', 10], ['Slået op', 'd', 17], ['Din overskrift', 't', 36], ['Din tekst', 't', 50], ['Din afsender', 't', 22], ['Gruppe', 't', 22]],
      raekker: e.fund.map(x => [tidspunkt(x.registreret), x.platform, x.url, STATUSNAVN[x.status], x.gemt ? 'Ja' : null, x.opfoelgning, noter.get(x.id)?.join('\n\n') ?? null, x.tags.join(', ') || null, x.sager.map(i => s.get(i)?.titel).filter(Boolean).join(', ') || null, x.profiler.join(', ') || null, x.relevans, tidspunkt(x.offentliggjort), x.overskrift, x.tekst, x.afsender, x.forum]) },
    { navn: 'Noter', kolonner: [['Skrevet', 'd', 17], ['Note', 't', 70], ['Hører til', 't', 11], ['Titel', 't', 44], ['Link', 'l', 44]], raekker: e.noter.filter(med).map(n => [tidspunkt(n.oprettet), n.tekst, ...om(n)]) },
    { navn: 'Sager', kolonner: [['Titel', 't', 50], ['Status', 't', 16], ['Følg op', 'i', 12], ['Oprettet', 'd', 17], ['Antal opslag', 'n', 13]], raekker: e.sager.map(x => [x.titel, STATUSNAVN[x.status], x.opfoelgning, tidspunkt(x.oprettet), e.fund.filter(y => y.sager.includes(x.id)).length]) },
    { navn: 'Kontakter', kolonner: [['Navn', 't', 28], ['Rolle', 't', 28], ['Telefon', 't', 16], ['Mail', 't', 32], ['Hører til', 't', 11], ['Titel', 't', 44], ['Link', 'l', 44]], raekker: e.kontakter.filter(med).map(k => [k.navn, k.rolle, k.telefon, k.mail, ...om(k)]) },
  ]
}

/** Celler, som et regneark ville læse som en formel, får en apostrof foran */
const ufarlig = (s: string) => (/^[\s]*[=+\-@\t\r]/.test(s) ? "'" + s : s)
export function tilCsv(a: Ark): string {
  const c = (x: Celle) => { if (x === null) return ''; const s = typeof x === 'number' ? String(x) : ufarlig(x); return /[";\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s }
  return '\ufeff' + [a.kolonner.map(k => k[0]), ...a.raekker].map(r => r.map(c).join(';')).join('\r\n') + '\r\n'
}

export function tilJson(e: Eksport): string { return JSON.stringify({ kilde: 'Kilderadar', eksporteret: new Date().toISOString(), ...e }, null, 2) }

// ---------- Excel. Filen er en zip med få XML-dele, så der er ikke brug for et bibliotek ----------

const x = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const HOVED = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', S = NS + 'spreadsheetml/2006/main', R = NS + 'officeDocument/2006/relationships', PR = NS + 'package/2006/relationships'
const kol = (i: number): string => (i < 26 ? '' : kol(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26))
/** Excels talformat for tid: dage siden 30. december 1899 */
const serie = (s: string) => Date.parse(s.length === 10 ? s + 'T00:00Z' : s.replace(' ', 'T') + 'Z') / 864e5 + 25569
const STIL = { t: 2, l: 3, d: 4, i: 5, n: 6 }
/** Excel tager højst 32.767 tegn i en celle */
const kort = (s: string) => (s.length > 32700 ? s.slice(0, 32600) + ' … (forkortet, se JSON)' : s)

function arkXml(a: Ark): { ark: string; rel: string } {
  const links: string[] = [], n = a.raekker.length + 1, sidst = kol(a.kolonner.length - 1)
  const celle = (v: Celle, r: number, i: number) => {
    const type = a.kolonner[i][1], ref = `${kol(i)}${r}`
    if (v === null || v === '') return ''
    if (typeof v === 'number') return `<c r="${ref}" s="${STIL.n}"><v>${v}</v></c>`
    if (type === 'd' || type === 'i') { const t = serie(v); if (!isNaN(t)) return `<c r="${ref}" s="${STIL[type]}"><v>${t}</v></c>` }
    const link = type === 'l' && /^https?:\/\//.test(v) && v.length < 2000 && links.length < 60000
    if (link) links.push(`${ref}\n${v}`)
    return `<c r="${ref}" s="${link ? STIL.l : STIL.t}" t="inlineStr"><is><t xml:space="preserve">${x(kort(v))}</t></is></c>`
  }
  // Rækkerne skal bygges først, fordi de samler linkene op
  const raekker = a.raekker.map((r, i) => `<row r="${i + 2}">${r.map((v, j) => celle(v, i + 2, j)).join('')}</row>`).join(''), l = links.map(y => y.split('\n'))
  return {
    ark: `${HOVED}<worksheet xmlns="${S}" xmlns:r="${R}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${a.kolonner.map(([, , b], i) => `<col min="${i + 1}" max="${i + 1}" width="${b}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${a.kolonner.map(([t], i) => `<c r="${kol(i)}1" s="1" t="inlineStr"><is><t>${x(t)}</t></is></c>`).join('')}</row>${raekker}</sheetData><autoFilter ref="A1:${sidst}${n}"/>${l.length ? `<hyperlinks>${l.map(([ref], i) => `<hyperlink ref="${ref}" r:id="rId${i + 1}"/>`).join('')}</hyperlinks>` : ''}</worksheet>`,
    rel: l.length ? `${HOVED}<Relationships xmlns="${PR}">${l.map(([, u], i) => `<Relationship Id="rId${i + 1}" Type="${R}/hyperlink" Target="${x(u)}" TargetMode="External"/>`).join('')}</Relationships>` : '',
  }
}

export function tilExcel(ark: Ark[]): Uint8Array<ArrayBuffer> {
  const dele = ark.map(arkXml), M = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const xf = (font: number, fyld: number, fmt: number, ombryd = true) => `<xf numFmtId="${fmt}" fontId="${font}" fillId="${fyld}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top"${ombryd ? ' wrapText="1"' : ''}/></xf>`
  return zip([
    ['[Content_Types].xml', `${HOVED}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${M}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${M}styles+xml"/>${ark.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${M}worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${HOVED}<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${HOVED}<workbook xmlns="${S}" xmlns:r="${R}"><sheets>${ark.map((a, i) => `<sheet name="${x(a.navn)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${ark.map((a, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${x(a.navn)}'!$A$1:$${kol(a.kolonner.length - 1)}$${a.raekker.length + 1}</definedName>`).join('')}</definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HOVED}<Relationships xmlns="${PR}">${ark.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${ark.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${HOVED}<styleSheet xmlns="${S}"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd\\-mm\\-yyyy\\ hh:mm"/><numFmt numFmtId="165" formatCode="dd\\-mm\\-yyyy"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF5B3FC4"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF19192E"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">${xf(0, 0, 0)}${xf(1, 2, 0)}${xf(0, 0, 0)}${xf(2, 0, 0, false)}${xf(0, 0, 164, false)}${xf(0, 0, 165, false)}${xf(0, 0, 0, false)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...dele.flatMap((d, i): [string, string][] => [[`xl/worksheets/sheet${i + 1}.xml`, d.ark], ...(d.rel ? [[`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, d.rel] as [string, string]] : [])]),
  ])
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
/** Zip uden komprimering */
function zip(filer: [string, string][]): Uint8Array<ArrayBuffer> {
  const e = new TextEncoder(), dele: Uint8Array[] = [], central: Uint8Array[] = []; let pos = 0
  const tal = (...l: [number, 2 | 4][]) => { const b = new DataView(new ArrayBuffer(l.reduce((n, y) => n + y[1], 0))); let i = 0; for (const [v, n] of l) { n === 2 ? b.setUint16(i, v, true) : b.setUint32(i, v, true); i += n } return new Uint8Array(b.buffer) }
  for (const [navn, tekst] of filer) {
    const n = e.encode(navn), d = e.encode(tekst); let c = 0xffffffff
    for (const b of d) c = CRC[(c ^ b) & 255] ^ (c >>> 8)
    c = (c ^ 0xffffffff) >>> 0
    // 0x21 er 1. januar 1980, zip-formatets nulpunkt
    const faelles: [number, 2 | 4][] = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [c, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]]
    const h = tal([0x04034b50, 4], ...faelles)
    central.push(tal([0x02014b50, 4], [20, 2], ...faelles, [0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]), n)
    dele.push(h, n, d); pos += h.length + n.length + d.length
  }
  const cl = central.reduce((n, y) => n + y.length, 0), alle = [...dele, ...central, tal([0x06054b50, 4], [0, 2], [0, 2], [filer.length, 2], [filer.length, 2], [cl, 4], [pos, 4], [0, 2])]
  const ud = new Uint8Array(alle.reduce((n, y) => n + y.length, 0)); let i = 0
  for (const y of alle) { ud.set(y, i); i += y.length }
  return ud
}
