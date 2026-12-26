import { memo, type HTMLAttributes, type Ref } from 'react'
import { DropdownMenu } from 'radix-ui'
import { Archive, Bookmark, Check, ExternalLink, EyeOff, Flag, Folder, FolderPlus, Heart, Link, ListX, MessageCircle, MessagesSquare, MoreHorizontal, NotebookPen, Repeat2, Trash2, TrendingUp, User } from 'lucide-react'
import { ARKIVSTATUS, STATUSNAVN, type Fund, type Profil } from '../../faelles/typer'
import { fremhaev, titel } from '../../faelles/tekst'
import { visDato, visTid } from '../../faelles/tid'
import { Ikon, Maerke, Radar } from './basis'
import { usePlatform } from './platforme'

export const SCOREHJAELP = 'Viser, hvor godt fundet passer til dine søgeord. Siger intet om, hvorvidt oplysningerne er rigtige.'

export const Fremhaevet = ({ f, t }: { f: Fund; t: string }) => <>{fremhaev(t, [...f.match.map(m => m.ord), ...(f.forklaring ?? []).flatMap(g => g.ord ?? [])]).map((d, i) => (d.m ? <mark key={i}>{d.t}</mark> : d.t))}</>

/** Link til originalen. I demoen findes opslaget ikke, og så siger vi det. */
export function Ud({ href, demo, label, onClick, ...r }: { href: string; demo: (() => void) | null; label?: string } & HTMLAttributes<HTMLElement> & { ref?: Ref<any> }) {
  return demo && href.startsWith('demo:')
    ? <a {...r} href="#" aria-label={label} title={label} onClick={e => { e.preventDefault(); e.stopPropagation(); onClick?.(e); demo() }} />
    : <a {...r} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} onClick={e => { e.stopPropagation(); onClick?.(e) }} />
}

export function Etiketter({ f, profiler }: { f: Fund; profiler: Profil[] }) {
  const p = profiler.filter(p => f.match.some(m => m.profil === p.id))
  return <>
    {p.map(p => <span key={p.id} className="tag"><span className="prik" style={{ background: p.farve }} />{p.navn}</span>)}
    {f.personer.map(p => <span key={'p' + p.id} className="tag !bg-himmel"><User size={13} aria-hidden />{p.navn}</span>)}
    {f.sager.map(s => <span key={'s' + s.id} className="tag !bg-felt"><Folder size={13} aria-hidden />{s.titel}</span>)}
    {f.tags.map(t => <span key={t} className="tag !bg-felt">{t}</span>)}
  </>
}

export interface Handlinger {
  aabn(f: Fund, note?: boolean): void
  gem(f: Fund): void
  flag(f: Fund): void
  irrelevant(f: Fund): void
  arkiver(f: Fund): void
  laest(f: Fund): void
  kopier(f: Fund): void
  slet(f: Fund): void
  faerre(f: Fund): void
  sag(f: Fund): void
  vaelg(id: number): void
  demolink: (() => void) | null
}

/** Afsender, eller stedet opslaget kom fra, når brugeren ikke har skrevet en afsender */
export function Afsender({ f }: { f: Fund }) {
  const p = usePlatform(f.platform).navn
  return <>{f.afsenderNavn ?? f.forum ?? (f.manuel ? p : 'Ukendt afsender')}</>
}

export const Kort = memo(function Kort({ f, profiler, h, aktiv, valg }: { f: Fund; profiler: Profil[]; h: Handlinger; aktiv: boolean; valg: boolean | null }) {
  const ny = f.status === 'ulaest', t = titel(f)
  const rest = f.tekst && !f.overskrift && f.tekst.startsWith(t) ? f.tekst.slice(t.length).trim() : f.tekst
  const vis = f.status !== 'ulaest' && f.status !== 'laest'
  const punkt = (ikon: React.ReactNode, navn: string, gaa: () => void) => <DropdownMenu.Item onSelect={gaa}>{ikon}{navn}</DropdownMenu.Item>
  return (
    <article id={'fund-' + f.id} data-fund={f.id} onClick={() => (valg === null ? h.aabn(f) : h.vaelg(f.id))}
      className={`kort relative mb-3 cursor-pointer px-5 pb-2 pt-[18px] transition-colors hover:border-lilla max-md:-mx-4 max-md:mb-0 max-md:rounded-none max-md:border-x-0 max-md:border-b-0 max-md:px-4 ${aktiv ? '!border-lilla' : ''} ${valg ? 'bg-lav' : ''}`}>
      <div className="mb-2.5 flex items-center gap-2.5 text-[13px] text-dim">
        {valg !== null && <input type="checkbox" className="size-5 flex-none accent-[#7353E8]" checked={valg} onChange={() => h.vaelg(f.id)} onClick={e => e.stopPropagation()} aria-label={`Vælg ${t}`} />}
        <Maerke p={f.platform} />
        <div className="min-w-0 flex-1 leading-[1.35]">
          <strong className="text-[14px] font-semibold text-ink"><Afsender f={f} /></strong> {f.afsenderHandle}{f.forum && f.afsenderNavn && <> i {f.forum}</>}
          <br />{visTid(f.offentliggjort ?? f.registreret)}{f.manuel ? ', tilføjet af dig' : `, fundet ${visTid(f.registreret)}`}
        </div>
        {f.score !== null && (
          <span className="flex flex-none items-center gap-2 text-right text-[12px] leading-[1.15] text-ink" title={SCOREHJAELP}>
            <Radar f={f} s={38} /><span><b className="block text-[20px] font-bold tracking-[-0.02em]">{f.score}</b>relevans</span>
          </span>
        )}
      </div>
      <h3>
        {ny && <span className="mr-2 inline-block size-[9px] rounded-full bg-lilla align-[2px]"><span className="sr-only">Ulæst. </span></span>}
        {f.slettet ? <span className="text-dim">{t}</span> : <Ud href={f.url} demo={h.demolink} className="inline underline-offset-[3px] hover:underline"><Fremhaevet f={f} t={t} /></Ud>}
      </h3>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">{rest && <p className="mt-1.5 line-clamp-4 max-w-[72ch] break-words"><Fremhaevet f={f} t={rest} /></p>}
          {f.linkTitel && <p className="mt-2 truncate text-[14px] text-dim">Linker til: <Fremhaevet f={f} t={f.linkTitel} /></p>}</div>
        {f.billede && <img src={f.billede} alt="" loading="lazy" referrerPolicy="no-referrer" className="mt-2 size-[84px] flex-none rounded-xl object-cover" onError={e => { e.currentTarget.style.display = 'none' }} />}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5 empty:hidden">
        {vis && <span className="tag !bg-himmel">{STATUSNAVN[f.status]}{f.opfoelgning && `, ${visDato(f.opfoelgning)}`}</span>}
        {f.hoejAktivitet && <span className="tag !bg-lime !text-nat"><TrendingUp size={14} aria-hidden />Høj aktivitet</span>}
        <Etiketter f={f} profiler={profiler} />
      </div>
      <div className="mt-3.5 flex flex-wrap items-center gap-x-4 border-t border-kant pt-1.5 text-[13px] text-dim">
        {f.svar !== null && <span className="flex items-center gap-1.5" title="Svar"><MessageCircle size={16} aria-label="Svar" />{f.svar}</span>}
        {f.reaktioner !== null && <span className="flex items-center gap-1.5" title="Synes godt om"><Heart size={16} aria-label="Synes godt om" />{f.reaktioner}</span>}
        {f.delinger !== null && <span className="flex items-center gap-1.5" title="Delinger"><Repeat2 size={16} aria-label="Delinger" />{f.delinger}</span>}
        {f.antalNoter > 0 && <span className="flex items-center gap-1.5"><NotebookPen size={16} aria-hidden />{f.antalNoter === 1 ? '1 note' : `${f.antalNoter} noter`}</span>}
        <div className="ml-auto flex max-md:ml-0 max-md:w-full max-md:justify-between" onClick={e => e.stopPropagation()}>
          {!f.slettet && <Ud href={f.url} demo={h.demolink} className="ik" label="Åbn originalopslaget"><ExternalLink size={18} /></Ud>}
          <Ikon t={f.gemt ? 'Fjern fra gemte' : 'Gem fund'} aria-pressed={f.gemt} onClick={() => h.gem(f)}><Bookmark size={18} fill={f.gemt ? 'currentColor' : 'none'} /></Ikon>
          <Ikon t={f.status === 'opfoelgning' ? 'Fjern fra opfølgning' : 'Markér til opfølgning'} aria-pressed={f.status === 'opfoelgning'} onClick={() => h.flag(f)}><Flag size={18} fill={f.status === 'opfoelgning' ? 'currentColor' : 'none'} /></Ikon>
          <Ikon t={f.status === 'irrelevant' ? 'Læg tilbage i feedet' : 'Markér som irrelevant'} aria-pressed={f.status === 'irrelevant'} onClick={() => h.irrelevant(f)}><EyeOff size={18} /></Ikon>
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger className="ik" aria-label="Flere handlinger" title="Flere handlinger"><MoreHorizontal size={18} /></DropdownMenu.Trigger>
            <DropdownMenu.Portal><DropdownMenu.Content className="menu" align="end" sideOffset={4} collisionPadding={12}>
              {!f.slettet && punkt(<Link size={16} />, 'Kopiér link', () => h.kopier(f))}
              {punkt(<NotebookPen size={16} />, 'Skriv en note', () => h.aabn(f, true))}
              {punkt(<FolderPlus size={16} />, 'Læg i en sag', () => h.sag(f))}
              {punkt(<Check size={16} />, ny ? 'Markér som læst' : 'Markér som ulæst', () => h.laest(f))}
              {punkt(<Archive size={16} />, f.status === 'arkiveret' ? 'Tag ud af arkivet' : 'Arkivér', () => h.arkiver(f))}
              {!f.slettet && (f.match.length > 0 || !f.manuel) && punkt(<ListX size={16} />, 'Vis færre af den slags', () => h.faerre(f))}
              {(f.manuel || ARKIVSTATUS.includes(f.status)) && punkt(<Trash2 size={16} />, 'Slet for altid', () => h.slet(f))}
              {f.traadUrl && !f.slettet && <DropdownMenu.Item asChild><Ud href={f.traadUrl} demo={h.demolink} className="w-full"><MessagesSquare size={16} />Åbn svarene</Ud></DropdownMenu.Item>}
              {f.afsenderUrl && !f.slettet && <DropdownMenu.Item asChild><Ud href={f.afsenderUrl} demo={h.demolink} className="w-full"><User size={16} />Åbn afsenderens profil</Ud></DropdownMenu.Item>}
            </DropdownMenu.Content></DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </div>
    </article>
  )
})
