import { useMemo, useState } from 'react'
import { DropdownMenu } from 'radix-ui'
import { Check, ClipboardPaste, ExternalLink, Layers, MoreHorizontal, Pause, Pencil, Play, Plus, Search, Trash2, X } from 'lucide-react'
import { HYPPIGHEDER, KATEGORIER, PRIORITETER, type Kilde, type KildeInd, type Kildeside, type Platform } from '../../faelles/typer'
import { gaetType, laesLink, laesListe, navnFraLink } from '../../faelles/link'
import { forsinket, mangler, ordn, type Orden } from '../../faelles/runde'
import type { Lager } from '../lager/lager'
import { Ikon, Maerke } from './basis'
import { Vindue } from './dialoger'
import { AabnKilde, Etiket, Rundeblok, type RundeT, type Rundevalg } from './Runde'

export interface Faelles { lager: Lager; hentK(): Promise<unknown>; fejl(e: unknown): void; besked(t: string, fortryd?: () => void): void }
const antal = (n: number, en: string, flere: string) => `${n} ${n === 1 ? en : flere}`

const Forslag = ({ id, l }: { id: string; l: string[] }) => <datalist id={id}>{[...new Set(l)].map(x => <option key={x} value={x} />)}</datalist>
function Valg({ kilder }: { kilder: Kilde[] }) {
  return <><Forslag id="omraader" l={['Næstved', 'Faxe', ...kilder.flatMap(k => k.omraade ?? [])]} /><Forslag id="kategorier" l={[...KATEGORIER, ...kilder.flatMap(k => k.kategori ?? [])]} /></>
}

function KildeDialog({ k, side, luk, ...x }: Faelles & { k: Kilde | null; side: Kildeside; luk(): void }) {
  const egne = side.platforme.filter(p => p.egen)
  const [v, setV] = useState<KildeInd>(k ? { ...k } : { navn: '', url: '', typeId: 0, prioritet: 2, hyppighed: 1 }), [fejl, setFejl] = useState(''), [i, setI] = useState(false), [roert, setRoert] = useState({ navn: !!k, type: !!k })
  const s = (a: Partial<KildeInd>) => { setV(o => ({ ...o, ...a })); setFejl('') }
  const platform = side.platforme.find(p => p.typer.some(t => t.id === v.typeId))
  const url = (u: string) => {
    const a: Partial<KildeInd> = { url: u }
    try {
      if (!/\.[a-z]{2}/i.test(u)) throw 0
      const l = laesLink(u, egne), p = side.platforme.find(p => p.id === l.platform)!
      if (!roert.type) a.typeId = (p.typer.find(t => t.navn === gaetType(l.url, l.platform)) ?? p.typer[0]).id
      if (!roert.navn) a.navn = navnFraLink(l.url)
    } catch {}
    s(a)
  }
  return (
    <Vindue titel={k ? 'Ret kilde' : 'Tilføj kilde'} luk={luk}>
      <Valg kilder={side.kilder} />
      <form className="grid gap-4" onSubmit={async e => {
        e.preventDefault(); if (i) return; setI(true)
        try {
          if (k) { await x.lager.retKilde(k.id, v); x.besked('Kilden er rettet') } else { const r = await x.lager.nyeKilder([v]); if (r.fandtes) { setFejl('Kilden ligger allerede på din liste.'); return } x.besked('Kilden er tilføjet og ligger på dagens runde') }
          await x.hentK(); luk()
        } catch (e) { setFejl((e as Error).message) } finally { setI(false) }
      }}>
        <div><label htmlFor="k-url" className="mb-1 block font-semibold">Link</label><input id="k-url" className="ind" autoFocus={!k} inputMode="url" autoCapitalize="off" spellCheck={false} placeholder="https://" value={v.url} onChange={e => url(e.target.value)} /></div>
        <div><label htmlFor="k-navn" className="mb-1 block font-semibold">Navn</label><input id="k-navn" className="ind" maxLength={200} value={v.navn} onChange={e => { setRoert({ ...roert, navn: true }); s({ navn: e.target.value }) }} /></div>
        <div className="grid grid-cols-2 gap-3">
          <label className="font-semibold">Platform<select className="ind mt-1 !font-normal" value={platform?.id ?? ''} onChange={e => { setRoert({ ...roert, type: true }); s({ typeId: side.platforme.find(p => p.id === e.target.value)!.typer[0].id }) }}><option value="" disabled>Vælg</option>{side.platforme.map(p => <option key={p.id} value={p.id}>{p.navn}</option>)}</select></label>
          <label className="font-semibold">Type<select className="ind mt-1 !font-normal" disabled={!platform} value={v.typeId} onChange={e => { setRoert({ ...roert, type: true }); s({ typeId: +e.target.value }) }}>{platform?.typer.map(t => <option key={t.id} value={t.id}>{t.navn}</option>)}</select></label>
          <label className="font-semibold">Hvor tit?<select className="ind mt-1 !font-normal" value={v.hyppighed} onChange={e => s({ hyppighed: +e.target.value })}>{HYPPIGHEDER.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></label>
          <label className="font-semibold">Prioritet<select className="ind mt-1 !font-normal" value={v.prioritet} onChange={e => s({ prioritet: +e.target.value })}>{PRIORITETER.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></label>
          <label className="font-semibold">Område<input className="ind mt-1 !font-normal" list="omraader" maxLength={80} value={v.omraade ?? ''} onChange={e => s({ omraade: e.target.value })} /></label>
          <label className="font-semibold">Kategori<input className="ind mt-1 !font-normal" list="kategorier" maxLength={80} value={v.kategori ?? ''} onChange={e => s({ kategori: e.target.value })} /></label>
        </div>
        {platform?.typer.find(t => t.id === v.typeId)?.navn === 'Gruppe' && <label className="font-semibold">Antal medlemmer<input className="ind mt-1 !font-normal" type="number" min={0} value={v.medlemmer ?? ''} onChange={e => s({ medlemmer: e.target.value === '' ? null : Math.max(0, Math.floor(+e.target.value)) })} /></label>}
        <label className="font-semibold">Note<textarea className="ind mt-1 !min-h-20 !font-normal" maxLength={5000} placeholder="Vises, når det er kildens tur" value={v.noter ?? ''} onChange={e => s({ noter: e.target.value })} /></label>
        {fejl && <p role="alert" className="text-fejl">{fejl}</p>}
        <button className="kn kn-p" disabled={i || !v.url.trim() || !v.navn.trim() || !v.typeId}>{i ? 'Gemmer …' : k ? 'Gem ændringer' : 'Tilføj kilde'}</button>
      </form>
    </Vindue>
  )
}

function ListeDialog({ side, luk, ...x }: Faelles & { side: Kildeside; luk(): void }) {
  const egne = side.platforme.filter(p => p.egen)
  const [t, setT] = useState(''), [navne, setNavne] = useState<Record<string, string>>({}), [typer, setTyper] = useState<Record<string, number>>({}), [ud, setUd] = useState<Set<string>>(new Set()), [f, setF] = useState({ omraade: '', kategori: '', hyppighed: 1 }), [i, setI] = useState(false)
  const l = useMemo(() => {
    const set = new Set(side.kilder.map(k => k.url)), her = new Set<string>()
    return laesListe(t, egne).map(x => { const d = x.fejl ? null : set.has(x.url) ? 'Ligger allerede på din liste' : her.has(x.url) ? 'Står to gange' : null; her.add(x.url); return { ...x, fejl: x.fejl ?? d } })
  }, [t, side])
  const med = l.filter(x => !x.fejl && !ud.has(x.url)), type = (y: (typeof l)[number]) => { const p = side.platforme.find(p => p.id === y.platform)!; return typer[y.url] ?? (p.typer.find(z => z.navn === y.type) ?? p.typer[0]).id }
  return (
    <Vindue titel="Indsæt mange kilder" bred luk={luk}>
      <Valg kilder={side.kilder} />
      <label className="block font-semibold" htmlFor="l-t">Én kilde pr. linje</label>
      <p className="mb-1.5 text-[13px] text-dim">Skriv navn og link i den rækkefølge, du vil. Mangler navnet, foreslår appen et. Platformene må gerne blandes.</p>
      <textarea id="l-t" autoFocus className="ind !min-h-32" value={t} onChange={e => setT(e.target.value)} placeholder={'Os i landsbyen https://facebook.com/groups/…\nhttps://instagram.com/…'} />
      {!!l.length && <>
        <ul className="mt-3">{l.map((y, n) => <li key={n} className={`flex items-center gap-2.5 border-t border-kant py-2 first:border-0 ${ud.has(y.url) ? 'opacity-50' : ''}`}>
          {y.fejl ? <><span className="min-w-0 flex-1 truncate text-dim">{y.raa}</span><span className="text-[13px] text-fejl">{y.fejl}</span></> : <>
            <Maerke p={y.platform} /><input className="ind !min-h-10 flex-1" aria-label={`Navn på kilde ${n + 1}`} value={navne[y.url] ?? y.navn} onChange={e => setNavne({ ...navne, [y.url]: e.target.value })} />
            <select className="ind !min-h-10 !w-[150px] max-md:!w-[112px]" aria-label={`Type for kilde ${n + 1}`} value={type(y)} onChange={e => setTyper({ ...typer, [y.url]: +e.target.value })}>{side.platforme.find(p => p.id === y.platform)!.typer.map(z => <option key={z.id} value={z.id}>{z.navn}</option>)}</select>
            <Ikon t={ud.has(y.url) ? 'Tag med igen' : 'Udelad'} onClick={() => { const s = new Set(ud); s.has(y.url) ? s.delete(y.url) : s.add(y.url); setUd(s) }}>{ud.has(y.url) ? <Plus size={17} /> : <X size={17} />}</Ikon></>}
        </li>)}</ul>
        <div className="mt-3 grid grid-cols-3 gap-3 border-t border-kant pt-4 max-md:grid-cols-1">
          <label className="font-semibold">Område for alle<input className="ind mt-1 !font-normal" list="omraader" value={f.omraade} onChange={e => setF({ ...f, omraade: e.target.value })} /></label>
          <label className="font-semibold">Kategori for alle<input className="ind mt-1 !font-normal" list="kategorier" value={f.kategori} onChange={e => setF({ ...f, kategori: e.target.value })} /></label>
          <label className="font-semibold">Hvor tit?<select className="ind mt-1 !font-normal" value={f.hyppighed} onChange={e => setF({ ...f, hyppighed: +e.target.value })}>{HYPPIGHEDER.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></label>
        </div></>}
      <button className="kn kn-p mt-4 w-full" disabled={i || !med.length} onClick={async () => {
        setI(true)
        try { const r = await x.lager.nyeKilder(med.map(y => ({ navn: (navne[y.url] ?? y.navn).trim() || y.navn, url: y.url, typeId: type(y), ...f }))); await x.hentK(); x.besked(`${antal(r.oprettet, 'kilde', 'kilder')} tilføjet`); luk() } catch (e) { x.fejl(e) } finally { setI(false) }
      }}>{i ? 'Tilføjer …' : med.length ? `Tilføj ${antal(med.length, 'kilde', 'kilder')}` : 'Tilføj kilder'}</button>
    </Vindue>
  )
}

const FARVER = ['#5C5D73', '#7353E8', '#0B7A75', '#B4235A', '#A0522D', '#2F6B2F']
function PlatformDialog({ side, luk, ...x }: Faelles & { side: Kildeside; luk(): void }) {
  const tom = { id: '', navn: '', farve: FARVER[0], soegeskabelon: '', vaert: '' }
  const [v, setV] = useState<typeof tom | null>(null), [fejl, setFejl] = useState(''), [i, setI] = useState(false), egen = !v?.id || side.platforme.find(p => p.id === v.id)?.egen
  const goer = async (fn: () => Promise<unknown>, t: string) => { if (i) return; setI(true); setFejl(''); try { await fn(); await x.hentK(); x.besked(t); setV(null) } catch (e) { setFejl((e as Error).message) } finally { setI(false) } }
  return (
    <Vindue titel={!v ? 'Platforme' : v.id ? v.navn : 'Ny platform'} luk={luk}>
      {!v ? <>
        <p className="mb-2 text-dim">Ret en søgeadresse, hvis en platform har ændret den, eller tilføj en platform, der mangler.</p>
        <ul>{side.platforme.map(p => <li key={p.id} className="flex items-center gap-3 border-t border-kant py-2 first:border-0"><Maerke p={p.id} /><span className="flex-1 font-medium">{p.navn}</span><Ikon t={`Ret ${p.navn}`} onClick={() => setV({ id: p.id, navn: p.navn, farve: p.farve ?? FARVER[0], soegeskabelon: p.soegeskabelon ?? '', vaert: p.vaert ?? '' })}><Pencil size={16} /></Ikon></li>)}</ul>
        <button className="kn kn-p mt-3 w-full" onClick={() => setV(tom)}><Plus size={18} />Ny platform</button></>
      : <form className="grid gap-4" onSubmit={e => { e.preventDefault(); goer(() => (v.id ? x.lager.retPlatform(v.id, v) : x.lager.nyPlatform(v)), v.id ? 'Platformen er rettet' : 'Platformen er tilføjet') }}>
        {egen && <><label className="font-semibold">Navn<input className="ind mt-1 !font-normal" autoFocus maxLength={40} value={v.navn} onChange={e => setV({ ...v, navn: e.target.value })} /></label>
          <label className="font-semibold">Adresse<input className="ind mt-1 !font-normal" autoCapitalize="off" spellCheck={false} placeholder="threads.com" value={v.vaert} onChange={e => setV({ ...v, vaert: e.target.value })} /><span className="mt-1 block text-[13px] font-normal text-dim">Så kan appen genkende links derfra.</span></label>
          <div role="group" aria-label="Farve"><span className="mb-2 block font-semibold">Farve</span><div className="flex gap-3">{FARVER.map((f, n) => <button type="button" key={f} className="size-9 rounded-full" style={{ background: f, outline: v.farve === f ? '3px solid var(--ink)' : undefined, outlineOffset: 3 }} aria-label={`Farve ${n + 1}`} aria-pressed={v.farve === f} onClick={() => setV({ ...v, farve: f })} />)}</div></div></>}
        <label className="font-semibold">Søgeadresse<input className="ind mt-1 !font-normal" autoCapitalize="off" spellCheck={false} placeholder="https://eksempel.dk/search?q={q}" value={v.soegeskabelon} onChange={e => setV({ ...v, soegeskabelon: e.target.value })} /><span className="mt-1 block text-[13px] font-normal text-dim">Skriv {'{q}'} dér, hvor søgeordet skal stå. Uden adresse vises platformen ikke under Søg selv videre.</span></label>
        {fejl && <p role="alert" className="text-fejl">{fejl}</p>}
        <div className="flex flex-wrap gap-2"><button className="kn kn-p" disabled={i || !v.navn.trim()}>Gem</button><button type="button" className="kn" onClick={() => { setFejl(''); setV(null) }}>Tilbage</button>{v.id && egen && <button type="button" className="kn ml-auto text-fejl" onClick={() => goer(() => x.lager.sletPlatform(v.id), 'Platformen er slettet')}>Slet</button>}</div>
      </form>}
    </Vindue>
  )
}

export const soegeadresse = (p: Platform, q: string) => p.soegeskabelon!.replaceAll('{q}', encodeURIComponent(q))
function SoegSelv({ side, ...x }: Faelles & { side: Kildeside }) {
  const [q, setQ] = useState(''), s = q.trim(), l = side.platforme.filter(p => p.soegeskabelon)
  const laeg = async (p: Platform) => { try { const r = await x.lager.nyeKilder([{ navn: `Søgning: ${s}`, url: soegeadresse(p, s), typeId: (p.typer.find(t => t.navn === 'Søgning') ?? p.typer[0]).id, hyppighed: 1 }]); await x.hentK(); x.besked(r.oprettet ? `Søgningen på ${p.navn} er lagt på runden` : 'Søgningen ligger allerede på runden') } catch (e) { x.fejl(e) } }
  return (
    <section className="kort p-5"><h2>Søg selv videre</h2><p className="mb-3 mt-1 text-[14px] text-dim">Åbner platformens egen søgning i en ny fane.</p>
      <label className="flex h-[46px] items-center gap-2.5 rounded-xl border border-kant px-3 text-dim focus-within:border-lilla"><Search size={17} aria-hidden /><input className="w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-dim" value={q} onChange={e => setQ(e.target.value)} placeholder="Fx Fensmark" aria-label="Søgeord" /></label>
      <div className="mt-2 flex flex-wrap gap-1.5">{['Næstved', 'Fensmark', 'Faxe', 'Haslev'].map(o => <button key={o} className="tag !min-h-8" onClick={() => setQ(o)}>{o}</button>)}</div>
      <ul className="mt-3">{l.map(p => <li key={p.id} className="flex items-center gap-2.5 border-t border-kant py-1">
        <Maerke p={p.id} />{s ? <a className="flex min-h-11 flex-1 items-center gap-2 font-medium underline-offset-[3px] hover:underline" href={soegeadresse(p, s)} target="_blank" rel="noopener noreferrer">Søg på {p.navn}<ExternalLink size={14} className="text-dim" aria-hidden /></a> : <span className="flex min-h-11 flex-1 items-center text-dim">Søg på {p.navn}</span>}
        {s && <Ikon t={`Læg søgningen på ${p.navn} på runden`} onClick={() => laeg(p)}><Plus size={17} /></Ikon>}</li>)}</ul>
    </section>
  )
}

type Gruppering = 'platform' | 'omraade' | 'kategori' | 'status'
type Vis = 'alle' | 'mangler' | 'forsinket' | 'pause'
export function Kildeskaerm({ side, r, v, ...x }: Faelles & { side: Kildeside; r: RundeT; v: Rundevalg }) {
  const [g, setG] = useState<Gruppering>('platform'), [vis, setVis] = useState<Vis>('alle'), [d, setD] = useState<'liste' | 'platforme' | 'ny' | Kilde | null>(null), [slet, setSlet] = useState<Kilde | null>(null)
  const { idag } = r, navn = (id: string) => side.platforme.find(p => p.id === id)?.navn ?? id
  const passer = (k: Kilde) => vis === 'alle' || (vis === 'mangler' ? mangler(k, idag) : vis === 'forsinket' ? forsinket(k, idag) > 0 : !k.aktiv)
  const STATUS = ['Mangler i dag', 'Set i dag', 'Senere', 'På pause'], status = (k: Kilde) => STATUS[!k.aktiv ? 3 : mangler(k, idag) ? 0 : k.idag === 'gennemgaaet' ? 1 : 2]
  const noegle = (k: Kilde) => g === 'platform' ? navn(k.platform) : g === 'omraade' ? k.omraade ?? 'Uden område' : g === 'kategori' ? k.kategori ?? 'Uden kategori' : status(k)
  const grupper = new Map<string, Kilde[]>()
  for (const k of ordn(side.kilder.filter(passer), 'prioritet', idag, [])) { const n = noegle(k); grupper.set(n, [...(grupper.get(n) ?? []), k]) }
  const plads = g === 'platform' ? side.platforme.map(p => p.navn) : g === 'status' ? STATUS : [...grupper.keys()].sort((a, b) => +a.startsWith('Uden ') - +b.startsWith('Uden ') || a.localeCompare(b, 'da'))
  const brugte = side.platforme.filter(p => side.kilder.some(k => k.platform === p.id)), sen = side.kilder.filter(k => forsinket(k, idag) > 0).length
  const pause = async (k: Kilde) => { try { await x.lager.retKilde(k.id, { ...k, aktiv: !k.aktiv }); await x.hentK(); x.besked(k.aktiv ? 'Kilden er sat på pause' : 'Kilden er med igen') } catch (e) { x.fejl(e) } }
  const knapper = <><button className="kn" onClick={() => setD('platforme')}><Layers size={18} />Platforme</button><button className="kn" onClick={() => setD('liste')}><ClipboardPaste size={18} />Indsæt mange</button><button className="kn kn-p" onClick={() => setD('ny')}><Plus size={18} />Tilføj kilde</button></>
  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><h1>Manuelle kilder</h1><p className="mt-1.5 text-dim">Appen åbner kilderne og husker, hvad du har set. Den henter ikke selv noget.</p></div>{!!side.kilder.length && <div className="flex flex-wrap gap-2 max-md:hidden">{knapper}</div>}</div>
      {!side.kilder.length ? <div className="kort mb-6 px-6 py-11 text-center"><h2>Byg din runde</h2><p className="mx-auto mb-4 mt-1.5 max-w-[50ch] text-dim">Tilføj grupper, sider, profiler, hashtags og søgninger, som du vil holde øje med. Har du en liste med links, kan du indsætte dem på én gang.</p><div className="flex flex-wrap justify-center gap-2">{knapper}</div></div> : <><Rundeblok r={r} v={v} /><div className="mt-3 flex flex-wrap gap-2 md:hidden">{knapper}</div></>}
      <div className={`mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 ${side.kilder.length ? 'xl:grid-cols-[minmax(0,1fr)_320px]' : 'max-w-[560px]'}`}>
        {!!side.kilder.length && <div><>
          <div className="mb-3 flex flex-wrap items-end gap-3 text-[13px] text-dim">
            <label>Rundens rækkefølge<select className="ind mt-1 block !w-auto" value={r.orden} onChange={e => r.setOrden(e.target.value as Orden)}><option value="prioritet">Efter prioritet</option><option value="platform">Platform for platform</option><option value="omraade">Område for område</option></select></label>
            {brugte.length > 1 && <label>Runden dækker<select className="ind mt-1 block !w-auto" value={r.platform ?? ''} onChange={e => r.setPlatform(e.target.value || null)}><option value="">Alle platforme</option>{brugte.map(p => <option key={p.id} value={p.id}>Kun {p.navn}</option>)}</select></label>}
            <label>Gruppér listen efter<select className="ind mt-1 block !w-auto" value={g} onChange={e => setG(e.target.value as Gruppering)}><option value="platform">Platform</option><option value="omraade">Område</option><option value="kategori">Kategori</option><option value="status">Status</option></select></label>
          </div>
          <div className="mb-3 flex gap-1.5 overflow-x-auto p-[3px] [scrollbar-width:none]" role="group" aria-label="Filtrér kilder">{([['alle', 'Alle'], ['mangler', 'Mangler i dag'], ['forsinket', sen ? `Forsinket (${sen})` : 'Forsinket'], ['pause', 'På pause']] as [Vis, string][]).map(([k, t]) => <button key={k} className="chip" aria-pressed={vis === k} onClick={() => setVis(k)}>{t}</button>)}</div>
          {!grupper.size && <div className="kort px-6 py-9 text-center"><h2>{vis === 'pause' ? 'Ingen kilder på pause' : 'Du er ajour'}</h2><button className="kn mt-3" onClick={() => setVis('alle')}>Vis alle kilder</button></div>}
          {plads.filter(n => grupper.has(n)).map(n => { const l = grupper.get(n)!, dagens = l.filter(k => k.idag || mangler(k, idag)); return (
            <section key={n} className="kort mb-3 px-[18px] pb-1.5 pt-3"><h3 className="flex items-center justify-between pb-1.5">{n}<span className="text-[13px] font-medium text-dim">{dagens.length ? `${dagens.filter(k => k.idag === 'gennemgaaet').length} af ${dagens.length} set i dag` : antal(l.length, 'kilde', 'kilder')}</span></h3>
              {l.map(k => <div key={k.id} data-kilde={k.id} className={`flex items-center gap-3 border-t border-kant py-1.5 ${k.aktiv ? '' : 'opacity-60'}`}>
                <Maerke p={k.platform} />
                <div className="min-w-0 flex-1 py-1"><AabnKilde k={k} v={v} className="inline break-words font-semibold underline-offset-[3px] hover:underline">{k.navn}</AabnKilde><div className="truncate text-[13px] text-dim">{[g === 'platform' ? null : navn(k.platform), k.type, g === 'omraade' ? null : k.omraade, HYPPIGHEDER.find(h => h[0] === k.hyppighed)?.[1]].filter(Boolean).join(', ')}</div><div className="mt-1 md:hidden"><Etiket k={k} idag={idag} /></div></div>
                <span className="max-md:hidden"><Etiket k={k} idag={idag} /></span>
                <div className="flex">{k.aktiv && k.idag !== 'gennemgaaet' && <Ikon t="Markér som gennemgået" onClick={() => v.svar(k, 'gennemgaaet')}><Check size={18} /></Ikon>}
                  <DropdownMenu.Root modal={false}><DropdownMenu.Trigger className="ik" aria-label={`Handlinger for ${k.navn}`}><MoreHorizontal size={18} /></DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content className="menu" align="end" collisionPadding={12}>
                    <DropdownMenu.Item onSelect={() => setD(k)}><Pencil size={16} />Ret</DropdownMenu.Item><DropdownMenu.Item onSelect={() => pause(k)}>{k.aktiv ? <><Pause size={16} />Sæt på pause</> : <><Play size={16} />Tag med igen</>}</DropdownMenu.Item><DropdownMenu.Item onSelect={() => setSlet(k)}><Trash2 size={16} />Slet</DropdownMenu.Item>
                  </DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root></div>
              </div>)}</section>) })}
        </></div>}
        <SoegSelv side={side} {...x} />
      </div>
      {d === 'liste' && <ListeDialog side={side} luk={() => setD(null)} {...x} />}
      {d === 'platforme' && <PlatformDialog side={side} luk={() => setD(null)} {...x} />}
      {d === 'ny' && <KildeDialog k={null} side={side} luk={() => setD(null)} {...x} />}
      {d && typeof d === 'object' && <KildeDialog k={d} side={side} luk={() => setD(null)} {...x} />}
      {slet && <Vindue titel="Slet kilden?" luk={() => setSlet(null)}><p>{slet.navn} forsvinder fra runden sammen med historikken over, hvornår du har set den. Opslag, du har gemt derfra, bliver liggende. Det kan ikke fortrydes.</p><div className="mt-5 flex gap-2"><button className="kn !bg-[#b92c3e] !text-white" onClick={async () => { try { await x.lager.sletKilde(slet.id); await x.hentK(); x.besked('Kilden er slettet'); setSlet(null) } catch (e) { x.fejl(e) } }}>Slet kilden</button><button className="kn" onClick={() => setSlet(null)}>Behold</button></div></Vindue>}
    </>
  )
}
