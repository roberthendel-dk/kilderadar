import { useEffect, useRef, useState } from 'react'
import { Download, FileSpreadsheet, Share, Smartphone, Upload } from 'lucide-react'
import { Brugerfejl } from '../../faelles/typer'
import { lavArk, tilCsv, tilExcel, tilJson, kunSag } from '../../faelles/eksport'
import { laesKopi, pakKopi, type Kopi } from '../../faelles/kopi'
import { dag, visTid } from '../../faelles/tid'
import type { Lager } from '../lager/lager'
import { gemFil } from '../gemfil'
import { Vindue } from './dialoger'

interface Props { lager: Lager; fejl(e: unknown): void; besked(s: string): void }
export type Format = 'xlsx' | 'csv' | 'json'
export async function eksporter(lager: Lager, format: Format, alt: boolean, sag?: { id: number; titel: string }): Promise<string> {
  let e = await lager.eksport(alt); if (sag) e = kunSag(e, sag.id)
  if (!e.fund.length && !e.noter.length && !e.sager.length && !e.kontakter.length) throw new Brugerfejl('Der er ikke noget at eksportere endnu.')
  const navn = `kilderadar-${sag ? sag.titel.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 50) || 'sag' : 'fund'}-${dag(new Date())}.${format}`, ark = lavArk(e)
  const r = format === 'xlsx' ? await gemFil(navn, tilExcel(ark), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') : format === 'csv' ? await gemFil(navn, tilCsv(ark[0]), 'text/csv') : await gemFil(navn, tilJson(e), 'application/json')
  return r === 'afbrudt' ? 'Filen blev ikke gemt' : e.fund.length === 1 ? '1 fund er eksporteret' : `${e.fund.length} fund er eksporteret`
}
export async function tagKopi(lager: Lager): Promise<boolean> {
  const t = await lager.kopi(); laesKopi(t)
  if ((await gemFil(`kilderadar-sikkerhedskopi-${dag(new Date())}.json`, t, 'application/json')) === 'afbrudt') return false
  await lager.kopiTaget(); return true
}

export function Eksport({ lager, fejl, besked }: Props) {
  const [alt, setAlt] = useState(false), [i, setI] = useState(false)
  const hent = async (f: Format) => { setI(true); try { besked(await eksporter(lager, f, alt)) } catch (e) { fejl(e) } finally { setI(false) } }
  return <section className="kort mb-3.5 p-6"><h2>Eksport</h2><p className="mb-3 mt-1 text-dim">Få dine noter, sager og kontakter ud med links til opslagene. Tekst og afsendere fra Bluesky er ikke med.</p>
    <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Hvad skal med?">{([[false, 'Fund, du har arbejdet med'], [true, 'Alle fund']] as const).map(([v, t]) => <button key={t} className="chip" aria-pressed={alt === v} onClick={() => setAlt(v)}>{t}</button>)}</div>
    <div className="flex flex-wrap gap-2"><button className="kn kn-p" disabled={i} onClick={() => hent('xlsx')}><FileSpreadsheet size={18} />Excel</button><button className="kn" disabled={i} onClick={() => hent('csv')}>CSV</button><button className="kn" disabled={i} onClick={() => hent('json')}>JSON</button></div>
    <p className="mt-3 text-[13px] text-dim">CSV har én linje pr. fund. Noter og kontakter på sager er kun med i Excel og JSON.</p></section>
}

const TAL = [['fund', 'fund', 'fund'], ['noter', 'note', 'noter'], ['sager', 'sag', 'sager'], ['kontakter', 'kontakt', 'kontakter'], ['kilder', 'manuel kilde', 'manuelle kilder'], ['personer', 'person', 'personer'], ['profiler', 'søgeprofil', 'søgeprofiler']] as const
const taelOp = (n: (k: (typeof TAL)[number][0]) => number) => { const l = TAL.flatMap(([k, en, flere]) => (n(k) ? [`${n(k)} ${n(k) === 1 ? en : flere}`] : [])); return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' og ' + l.at(-1) }

export function Sikkerhedskopi({ lager, fejl, besked, opdater }: Props & { opdater(): void }) {
  const fil = useRef<HTMLInputElement>(null), [k, setK] = useState<Kopi | null>(null), [maade, setMaade] = useState<'flet' | 'erstat'>('flet'), [i, setI] = useState(false), [x, setX] = useState('')
  const tag = async () => { setI(true); try { besked((await tagKopi(lager)) ? 'Sikkerhedskopien er hentet' : 'Kopien blev ikke gemt'); opdater() } catch (e) { fejl(e) } finally { setI(false) } }
  const vaelg = async (f?: File) => { if (!f) return; try { setK(laesKopi(await f.text())); setMaade('flet'); setX('') } catch (e) { fejl(e) } finally { fil.current!.value = '' } }
  const gendan = async () => {
    setI(true); setX('')
    try {
      // Fortryder brugeren, er der altid en kopi af det, der blev slettet
      if (maade === 'erstat' && !(await tagKopi(lager))) return setX('Kopien af det nuværende blev ikke gemt, så intet er ændret.')
      const nye = await lager.laegKopiInd(maade, pakKopi(k!)), t = taelOp(n => nye[n] ?? 0)
      setK(null); opdater(); besked(t ? `Lagt ind: ${t}` : 'Alt i kopien lå der i forvejen')
    } catch (e) { setX((e as Error).message) } finally { setI(false) }
  }
  return <section className="kort mb-3.5 p-6"><h2>Sikkerhedskopi</h2>
    {lager.demo ? <p className="mt-1 text-dim">I den rigtige app kan du hente alt dit arbejde som én fil og lægge det ind igen. Demoen har ikke noget at gemme.</p> : <>
      <p className="mb-3 mt-1 text-dim">Én fil med noter, sager, kontakter, kilder, personer, søgeprofiler og indstillinger. Filen er ikke krypteret, så gem den et sikkert sted. Adgangskoder er aldrig med.</p>
      <div className="flex flex-wrap gap-2"><button className="kn kn-p" disabled={i} onClick={tag}><Download size={18} />Hent sikkerhedskopi</button><button className="kn" disabled={i} onClick={() => fil.current!.click()}><Upload size={18} />Læg en kopi ind</button></div>
      <input ref={fil} type="file" accept=".json,application/json" hidden aria-label="Vælg sikkerhedskopi" onChange={e => vaelg(e.target.files?.[0])} /></>}
    {k && <Vindue titel="Læg en kopi ind" luk={() => !i && setK(null)}>
      <p>Kopien er fra {visTid(k.lavet)} og har {taelOp(n => k.data[n].length) || 'intet arbejde'}.</p>
      <fieldset className="mt-4 grid gap-2.5"><legend className="sr-only">Hvordan skal kopien lægges ind?</legend>{([['flet', 'Flet ind', 'Lægger det til, der mangler. Er noget rettet begge steder, vinder den nyeste udgave. Intet slettes.'], ['erstat', 'Erstat alt', 'Sletter alle fund, noter, sager, kontakter, kilder, personer og søgeprofiler i appen og lægger kopien ind. Du får først en kopi af det nuværende.']] as const).map(([v, t, f]) =>
        <label key={v} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-kant p-4 has-checked:border-lilla has-checked:bg-felt"><input type="radio" name="maade" className="mt-1 size-4 flex-none accent-[#7353E8]" checked={maade === v} onChange={() => setMaade(v)} /><span><b className="font-semibold">{t}</b><span className="block text-[14px] text-dim">{f}</span></span></label>)}</fieldset>
      <p className="mt-4 text-[14px] text-dim">Opslag fra Bluesky kommer ind uden tekst. Teksten hentes igen, når du trykker Scan nu.</p>
      {x && <p role="alert" className="mt-3 text-fejl">{x}</p>}
      <div className="mt-5 flex flex-wrap gap-2"><button className={`kn ${maade === 'erstat' ? '!bg-[#b92c3e] !text-white' : 'kn-p'}`} disabled={i} onClick={gendan}>{i ? 'Lægger ind …' : maade === 'erstat' ? 'Erstat alt med kopien' : 'Flet kopien ind'}</button><button className="kn" disabled={i} onClick={() => setK(null)}>Fortryd</button></div></Vindue>}
  </section>
}

interface Installer extends Event { prompt(): Promise<unknown> }
let klar: Installer | null = null
const vent = new Set<() => void>()
if (typeof window !== 'undefined') addEventListener('beforeinstallprompt', e => { e.preventDefault(); klar = e as Installer; vent.forEach(f => f()) })

export function Installation() {
  const [, tegn] = useState(0), iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  useEffect(() => { const f = () => tegn(n => n + 1); vent.add(f); return () => { vent.delete(f) } }, [])
  if (matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone) return null
  return <section className="kort mb-3.5 p-6"><h2 className="flex items-center gap-2"><Smartphone size={19} aria-hidden />Kilderadar som app</h2>
    {klar ? <><p className="mb-3 mt-1 text-dim">Få Kilderadar i sit eget vindue med et ikon.</p><button className="kn kn-p" onClick={async () => { await klar!.prompt(); klar = null; tegn(n => n + 1) }}>Installer</button></>
      : <><p className="mt-1 text-dim">{iphone ? 'Læg Kilderadar på hjemmeskærmen:' : 'På iPhone gør du sådan:'}</p><ol className="mt-2 grid list-decimal gap-1 pl-5"><li>Åbn Kilderadar i Safari.</li><li>Tryk på <Share size={16} className="inline align-[-2px]" aria-hidden /> Del. Nogle steder ligger den under de tre prikker.</li><li>Vælg Føj til hjemmeskærm, og tryk Tilføj.</li></ol><p className="mt-2 text-[14px] text-dim">Du skal logge ind én gang mere i appen, fordi den ikke deler login med Safari.</p></>}</section>
}
