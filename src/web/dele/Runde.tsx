import { useState } from 'react'
import { Bookmark, Check, ExternalLink, SkipForward } from 'lucide-react'
import type { Kilde, Kildeside, Resultat } from '../../faelles/typer'
import { forsinket, runde, statusTekst, type Orden } from '../../faelles/runde'
import { dag } from '../../faelles/tid'
import { Ud } from './Kort'
import { usePlatform } from './platforme'

const laes = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const skriv = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch {} }

/** Rundens valg. Den åbnede kilde huskes, så man kan komme tilbage til den efter en genindlæsning */
export function useRunde(ks: Kildeside | null, demo: boolean) {
  const n = demo ? 'kr-d-' : 'kr-s-'
  const [orden, setO] = useState<Orden>(() => (laes(n + 'orden') as Orden) || 'prioritet'), [platform, setP] = useState<string | null>(() => laes(n + 'platform')), [aaben, setA] = useState<number | null>(() => Number(laes(n + 'aaben')) || null)
  const idag = dag(new Date()), kun = platform && ks?.kilder.some(k => k.platform === platform) ? platform : null
  const r = runde(ks?.kilder ?? [], orden, kun, idag, ks?.platforme.map(p => p.id) ?? [])
  // Den åbnede kilde bliver stående, også hvis rækkefølgen ændres
  const naeste = r.koe.find(k => k.id === aaben) ?? r.koe[0] ?? null
  return {
    ...r, naeste, idag, orden, platform: kun, erAaben: !!naeste && naeste.id === aaben,
    setOrden: (o: Orden) => { skriv(n + 'orden', o); setO(o) }, setPlatform: (p: string | null) => { skriv(n + 'platform', p); setP(p) },
    aabn: (id: number | null) => { skriv(n + 'aaben', id === null ? null : String(id)); setA(id) },
  }
}
export type RundeT = ReturnType<typeof useRunde>

export function Fremdrift({ r }: { r: RundeT }) {
  const t = `${r.set} af ${r.ialt} kilder gennemgået`
  return r.ialt <= 30
    ? <div className="flex gap-[3px]" role="img" aria-label={t}>{Array.from({ length: r.ialt }, (_, i) => <i key={i} className={`h-2 flex-1 rounded-[3px] ${i < r.set ? 'bg-lime' : i < r.set + r.sprunget ? 'bg-[#77789A]' : 'bg-[#3A3A58]'}`} />)}</div>
    : <div className="h-2 overflow-hidden rounded bg-[#3A3A58]" role="img" aria-label={t}><i className="block h-full bg-lime" style={{ width: `${(100 * r.set) / r.ialt}%` }} /></div>
}
export function Etiket({ k, idag }: { k: Kilde; idag: string }) {
  const s = statusTekst(k, idag)
  return <span className={`tag whitespace-nowrap ${s.slags === 'klar' ? '!bg-mark' : s.slags === 'sen' ? '!bg-fersk' : s.slags === 'mangler' ? '' : '!bg-felt'}`}>{s.t}</span>
}

export interface Rundevalg { aabn(k: Kilde): void; svar(k: Kilde, r: Resultat): void; gemOpslag(k: Kilde): void; demo: boolean }
/** Åbner kilden i en ny fane og husker, at den er åbnet. Den bliver aldrig automatisk markeret som set. */
export const AabnKilde = ({ k, v, className, children }: { k: Kilde; v: Rundevalg; className?: string; children: React.ReactNode }) =>
  <Ud href={k.url} demo={v.demo ? () => v.aabn(k) : null} className={className} onClick={() => { if (!v.demo || !k.url.startsWith('demo:')) v.aabn(k) }}>{children}</Ud>

export function Rundeblok({ r, v }: { r: RundeT; v: Rundevalg }) {
  const n = r.naeste, p = usePlatform(n?.platform ?? 'web').navn
  if (!r.ialt) return <section className="nat rounded-[20px] bg-nat px-6 py-6 text-white dark-kant"><h2 className="!text-[24px] !font-bold">Ingen kilder i dag</h2><p className="mt-1.5 text-[14px] text-[#C9CADC]">{r.platform ? 'Der er intet at se på den platform i dag.' : 'De næste ligger klar, når det bliver deres tur.'}</p></section>
  return (
    <section className="nat dark-kant grid items-center gap-x-7 gap-y-5 rounded-[20px] bg-nat px-6 py-6 text-white md:grid-cols-[minmax(0,1fr)_auto] max-md:p-5" aria-label="Dagens runde">
      <div>
        <p className="text-[14px] text-[#C9CADC]">{r.set} af {r.ialt} gennemgået i dag{r.sprunget > 0 && `, ${r.sprunget} sprunget over`}</p>
        <h2 className="mt-1 !text-[26px] !font-bold !tracking-[-0.025em] break-words">{n ? n.navn : 'Runden er færdig'}</h2>
        <p className="mt-1.5 text-[14px] text-[#C9CADC]">{n ? [p, n.type.toLowerCase(), n.omraade].filter(Boolean).join(', ') + '. ' + (forsinket(n, r.idag) ? statusTekst(n, r.idag).t + '.' : !n.sidst ? 'Ikke set før.' : '') : 'Godt gået. Næste runde ligger klar i morgen.'}</p>
        {n?.noter && <p className="mt-2 whitespace-pre-line border-l-2 border-[#44446a] pl-3 text-[14px] text-[#E4E4F0]">{n.noter}</p>}
      </div>
      {n && <div className="flex flex-wrap gap-2 max-md:[&>*]:flex-1">
        {r.erAaben ? <>
          <button className="kn whitespace-nowrap !bg-lime !text-nat" onClick={() => v.svar(n, 'gennemgaaet')}><Check size={18} />Gennemgået</button>
          <button className="kn whitespace-nowrap !bg-[#33334F]" onClick={() => v.gemOpslag(n)}><Bookmark size={18} />Gem et opslag herfra</button>
          <button className="kn whitespace-nowrap !bg-[#33334F]" onClick={() => v.svar(n, 'sprunget_over')}><SkipForward size={18} />Spring over</button>
        </> : <AabnKilde k={n} v={v} className="kn whitespace-nowrap !bg-lime !text-nat"><ExternalLink size={18} />{p === 'Anden webside' ? 'Åbn siden' : `Åbn ${p}`}</AabnKilde>}
      </div>}
      <div className="md:col-span-2"><Fremdrift r={r} /></div>
    </section>
  )
}

/** Det lille kort på overblikket */
export function Rundekort({ r, v, til }: { r: RundeT; v: Rundevalg; til(): void }) {
  const n = r.naeste, p = usePlatform(n?.platform ?? 'web').navn
  return (
    <section className="nat dark-kant rounded-[18px] bg-nat p-5 text-white max-xl:grid max-xl:grid-cols-[minmax(0,1fr)_auto] max-xl:items-center max-xl:gap-x-4 max-xl:px-4 max-xl:py-3.5" aria-label="Din morgenrunde">
      <h2 className="max-xl:hidden">Din morgenrunde</h2>
      <div className="text-[44px] font-bold leading-none tracking-[-0.04em] xl:mb-3.5 xl:mt-3.5 max-xl:text-[28px]">{r.set} <span className="text-[17px] font-medium tracking-[-0.01em] text-[#C9CADC] max-xl:mt-1 max-xl:block max-xl:text-[14px]">af {r.ialt} kilder gennemgået</span></div>
      <div className="max-xl:order-3 max-xl:col-span-2 max-xl:mt-3"><Fremdrift r={r} /></div>
      <p className="mb-3.5 mt-3.5 text-[14px] text-[#C9CADC] max-xl:hidden">{n ? `Næste: ${n.navn}, ${p}` : 'Runden er færdig for i dag.'}</p>
      {n ? r.erAaben ? <button className="kn !bg-lime !text-nat xl:w-full" onClick={til}>Fortsæt gennemgang</button> : <AabnKilde k={n} v={{ ...v, aabn: k => { v.aabn(k); til() } }} className="kn !bg-lime !text-nat xl:w-full">Fortsæt gennemgang</AabnKilde>
        : <button className="kn !bg-[#33334F] xl:w-full" onClick={til}>Se kilderne</button>}
    </section>
  )
}
