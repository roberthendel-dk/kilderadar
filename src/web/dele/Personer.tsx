import { useEffect, useState } from 'react'
import { Check, ClipboardPaste, Pencil, Plus, X } from 'lucide-react'
import type { Foelg, Kildeside, Person, PersonInd } from '../../faelles/typer'
import { gaetType, laesLink } from '../../faelles/link'
import { Ikon, Maerke } from './basis'
import { Ud } from './Kort'
import { Vindue } from './dialoger'
import type { Faelles } from './Kilder'
import { vurderAlle } from './Profil'

/** Navn; parti; kommune; rolle. Semikolon eller tabulator, så det kan kopieres fra et regneark */
export const laesPersoner = (t: string): PersonInd[] => t.split(/\r?\n/).map(l => l.split(/[;\t]/).map(x => x.trim())).filter(l => l[0]).slice(0, 200).map(([navn, parti, kommune, rolle]) => ({ navn, parti, kommune, rolle }))

function PersonDialog({ p, side, luk, gemt, ...x }: Faelles & { p: Person | null; side: Kildeside; luk(): void; gemt(): Promise<unknown> }) {
  const [v, setV] = useState({ navn: p?.navn ?? '', rolle: p?.rolle ?? '', parti: p?.parti ?? '', kommune: p?.kommune ?? '' }), [regel, setRegel] = useState({ aktiv: p?.aktiv ?? true, flertydigt: p?.flertydigt ?? false, former: p?.navneformer.join(', ') ?? '' }), [foelg, setFoelg] = useState<Record<string, Foelg>>(Object.fromEntries(p?.profiler.filter(y => y.platform === 'bluesky').map(y => [y.url, y.foelg]) ?? [])), [l, setL] = useState<string[]>(p?.profiler.map(x => x.url) ?? []), [ny, setNy] = useState(''), [fejl, setFejl] = useState(''), [i, setI] = useState(false), [slet, setSlet] = useState(false)
  const egne = side.platforme.filter(p => p.egen), platform = (u: string) => p?.profiler.find(x => x.url === u)?.platform ?? laesLink(u, egne).platform
  const tag = (): string[] | null => { if (!ny.trim()) return l; try { const { url } = laesLink(ny, egne), n = l.includes(url) ? l : [...l, url]; setL(n); setNy(''); setFejl(''); return n } catch (e) { setFejl((e as Error).message); return null } }
  const felt = (k: keyof typeof v, t: string, liste?: string) => <label className="font-semibold">{t}<input className="ind mt-1 !font-normal" maxLength={120} list={liste} value={v[k]} onChange={e => setV({ ...v, [k]: e.target.value })} /></label>
  if (slet && p) return <Vindue titel={`Slet ${p.navn}?`} luk={luk}><p>Personen og listen over profiler slettes. Profiler, du har lagt på runden, bliver liggende dér. Det kan ikke fortrydes.</p><div className="mt-5 flex gap-2"><button className="kn !bg-[#b92c3e] !text-white" onClick={async () => { try { await x.lager.sletPerson(p.id); await gemt(); x.besked('Personen er slettet'); luk() } catch (e) { x.fejl(e) } }}>Slet personen</button><button className="kn" onClick={() => setSlet(false)}>Behold</button></div></Vindue>
  return (
    <Vindue titel={p ? 'Ret person' : 'Tilføj person'} luk={luk}>
      <form className="grid gap-4" onSubmit={async e => {
        e.preventDefault(); if (i) return; const profiler = tag(); if (!profiler) return; setI(true)
        const ind = { ...v, profiler, aktiv: regel.aktiv, flertydigt: regel.flertydigt, navneformer: regel.former.split(',').map(y => y.trim()).filter(Boolean), foelg: Object.fromEntries(Object.entries(foelg).filter(([u, f]) => profiler.includes(u) && f !== (p?.profiler.find(y => y.url === u)?.foelg ?? 'nej'))) }
        try { p ? await x.lager.retPerson(p.id, ind) : await x.lager.nyePersoner([ind]); await vurderAlle(x.lager); await gemt(); x.besked(p ? 'Ændringerne er gemt' : 'Personen er tilføjet'); luk() } catch (e) { setFejl((e as Error).message) } finally { setI(false) }
      }}>
        {felt('navn', 'Navn')}
        <div className="grid grid-cols-2 gap-3">{felt('parti', 'Parti eller liste')}{felt('kommune', 'Kommune', 'kommuner')}</div>{felt('rolle', 'Rolle')}
        <datalist id="kommuner"><option value="Næstved" /><option value="Faxe" /></datalist>
        <div><label htmlFor="p-ny" className="mb-1 block font-semibold">Profiler</label>
          {l.map(u => <div key={u} className="flex flex-wrap items-center gap-x-2.5 border-t border-kant py-1 first-of-type:border-0"><Maerke p={platform(u)} /><span className="min-w-0 flex-1 truncate text-[14px]">{u.replace('https://', '')}</span>
            {platform(u) === 'bluesky' && <select className="ind !min-h-10 !w-auto max-w-[210px]" aria-label="Følg profilen automatisk" value={foelg[u] ?? 'nej'} onChange={e => setFoelg({ ...foelg, [u]: e.target.value as Foelg })}><option value="nej">Følg ikke</option><option value="match">Følg, når det passer til en profil</option><option value="alt">Følg alle opslag</option></select>}<Ikon t="Fjern profilen" type="button" onClick={() => setL(l.filter(x => x !== u))}><X size={16} /></Ikon></div>)}
          <div className="mt-1 flex gap-2"><input id="p-ny" className="ind" inputMode="url" autoCapitalize="off" spellCheck={false} placeholder="Indsæt link til en profil" value={ny} onChange={e => { setNy(e.target.value); setFejl('') }} onKeyDown={e => { if (e.key === 'Enter' && ny.trim()) { e.preventDefault(); tag() } }} /><button type="button" className="kn" disabled={!ny.trim()} onClick={tag}>Tilføj</button></div></div>
        <fieldset className="grid gap-2.5 border-t border-kant pt-4"><legend className="sr-only">Automatisk søgning</legend>
          <label className="flex items-start gap-2.5"><input type="checkbox" className="mt-1 size-4 accent-[#7353E8]" checked={regel.aktiv} onChange={e => setRegel({ ...regel, aktiv: e.target.checked })} /><span>Søg efter navnet på Bluesky<span className="block text-[13px] text-dim">Sammen med de andre søgninger. Hele navnet skal stå i opslaget.</span></span></label>
          {regel.aktiv && <><label className="flex items-start gap-2.5"><input type="checkbox" className="mt-1 size-4 accent-[#7353E8]" checked={regel.flertydigt} onChange={e => setRegel({ ...regel, flertydigt: e.target.checked })} /><span>Andre kan hedde det samme<span className="block text-[13px] text-dim">Så skal opslaget også nævne kommunen, partiet eller fx byrådet.</span></span></label>
            <label className="text-[14px]">Andre måder at skrive navnet på<input className="ind mt-1" placeholder="Adskil med komma" value={regel.former} onChange={e => setRegel({ ...regel, former: e.target.value })} /></label></>}</fieldset>
        {fejl && <p role="alert" className="text-fejl">{fejl}</p>}
        <div className="flex gap-2"><button className="kn kn-p flex-1" disabled={i || !v.navn.trim()}>{i ? 'Gemmer …' : 'Gem person'}</button>{p && <button type="button" className="kn text-fejl" onClick={() => setSlet(true)}>Slet</button>}</div>
      </form>
    </Vindue>
  )
}

export function Personskaerm({ side, ...x }: Faelles & { side: Kildeside }) {
  const [l, setL] = useState<Person[] | null>(null), [d, setD] = useState<Person | 'ny' | 'liste' | null>(null), [t, setT] = useState(''), [q, setQ] = useState('')
  const hent = () => Promise.all([x.lager.personer().then(setL), x.hentK()])
  useEffect(() => { x.lager.personer().then(setL, e => { setL([]); x.fejl(e) }) }, [])
  const laeg = async (p: Person, pr: Person['profiler'][number]) => {
    const pl = side.platforme.find(y => y.id === pr.platform)!, type = pr.url.startsWith('demo:') ? 'Profil' : gaetType(pr.url, pr.platform)
    try { await x.lager.nyeKilder([{ navn: `${p.navn} på ${pl.id === 'web' ? 'egen side' : pl.navn}`, url: pr.url, typeId: (pl.typer.find(t => t.navn === type) ?? pl.typer.find(t => t.navn === 'Profil') ?? pl.typer[0]).id, omraade: p.kommune, kategori: 'Politik', hyppighed: 1, personProfilId: pr.id }]); await hent(); x.besked(`${p.navn} er lagt på runden`) } catch (e) { x.fejl(e) }
  }
  const nye = laesPersoner(t), vis = (l ?? []).filter(p => !q.trim() || [p.navn, p.parti, p.kommune, p.rolle].some(s => s?.toLowerCase().includes(q.trim().toLowerCase())))
  const knapper = <><button className="kn" onClick={() => setD('liste')}><ClipboardPaste size={18} />Indsæt mange</button><button className="kn kn-p" onClick={() => setD('ny')}><Plus size={18} />Tilføj person</button></>
  return (
    <div className="max-w-[900px]">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><h1>Personer</h1><p className="mt-1.5 max-w-[60ch] text-dim">Politikere og andre med en offentlig rolle. Deres navne bliver søgt på Bluesky, og deres profiler kan lægges på runden med ét klik.</p></div>{!!l?.length && <div className="flex flex-wrap gap-2">{knapper}</div>}</div>
      {l === null ? <p role="status" className="text-dim">Henter …</p> : !l.length ? <div className="kort px-6 py-11 text-center"><h2>Listen er tom</h2><p className="mx-auto mb-4 mt-1.5 max-w-[48ch] text-dim">Begynd med byrådet i Næstved eller Faxe. Du kan kopiere navnene fra et regneark og indsætte dem på én gang.</p><div className="flex flex-wrap justify-center gap-2">{knapper}</div></div> : <>
        {l.length > 8 && <input className="ind mb-3 max-w-[360px]" value={q} onChange={e => setQ(e.target.value)} placeholder="Find navn, parti eller kommune" aria-label="Find person" />}
        {vis.map(p => <article key={p.id} className="kort mb-3 px-5 py-4"><div className="flex items-start gap-3"><div className="min-w-0 flex-1"><h2>{p.navn}</h2><p className="mt-0.5 text-[14px] text-dim">{[p.rolle, p.parti, p.kommune].filter(Boolean).join(', ') || 'Ingen oplysninger endnu'}</p></div><Ikon t={`Ret ${p.navn}`} onClick={() => setD(p)}><Pencil size={17} /></Ikon></div>
          {!!p.profiler.length && <ul className="mt-2">{p.profiler.map(pr => <li key={pr.id} className="flex items-center gap-3 border-t border-kant py-1.5"><Maerke p={pr.platform} /><Ud href={pr.url} demo={() => x.besked('I demoen findes profilen ikke.')} className="inline min-w-0 flex-1 truncate py-2 text-[14px] underline-offset-[3px] hover:underline">{pr.url.startsWith('demo:') ? `Profil på ${side.platforme.find(y => y.id === pr.platform)?.navn}` : pr.url.replace('https://', '')}</Ud>{pr.foelg !== 'nej' && <span className="tag !bg-himmel max-md:hidden">Følges automatisk</span>}{pr.paaRunden ? <span className="tag !bg-mark"><Check size={14} aria-hidden />På runden</span> : <button className="kn !min-h-10" onClick={() => laeg(p, pr)}>Læg på runden</button>}</li>)}</ul>}</article>)}
        {!vis.length && <p className="text-dim">Ingen passer til "{q}".</p>}</>}
      {d === 'liste' && <Vindue titel="Indsæt mange personer" bred luk={() => setD(null)}><label htmlFor="pl" className="font-semibold">Én person pr. linje</label><p className="mb-1.5 text-[13px] text-dim">Navn; parti; kommune; rolle. Kun navnet er nødvendigt. Du kan også kopiere fire kolonner direkte fra et regneark.</p>
        <textarea id="pl" autoFocus className="ind !min-h-40" value={t} onChange={e => setT(e.target.value)} placeholder="Fornavn Efternavn; Parti; Næstved; Medlem af byrådet" />
        {!!nye.length && <ul className="mt-2 max-h-56 overflow-y-auto">{nye.map((p, i) => <li key={i} className="border-t border-kant py-2 first:border-0"><b className="font-semibold">{p.navn}</b> <span className="text-dim">{[p.rolle, p.parti, p.kommune].filter(Boolean).join(', ')}{l?.some(y => y.navn.toLowerCase() === p.navn.toLowerCase()) && ' (navnet er allerede på listen)'}</span></li>)}</ul>}
        <button className="kn kn-p mt-4 w-full" disabled={!nye.length} onClick={async () => { try { await x.lager.nyePersoner(nye); await vurderAlle(x.lager); await hent(); x.besked(nye.length === 1 ? '1 person tilføjet' : `${nye.length} personer tilføjet`); setT(''); setD(null) } catch (e) { x.fejl(e) } }}>{nye.length ? `Tilføj ${nye.length === 1 ? '1 person' : `${nye.length} personer`}` : 'Tilføj personer'}</button></Vindue>}
      {d === 'ny' && <PersonDialog p={null} side={side} luk={() => setD(null)} gemt={hent} {...x} />}
      {d && typeof d === 'object' && <PersonDialog p={d} side={side} luk={() => setD(null)} gemt={hent} {...x} />}
    </div>
  )
}
