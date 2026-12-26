import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, Trash2, X } from 'lucide-react'
import type { Ord, Personregel, ProfilFuld, ProfilInd, Proeve, Relevans } from '../../faelles/typer'
import { goerKlar, INTERVALLER, rundetid, soegeplan, vurder } from '../../faelles/regler'
import type { Lager } from '../lager/lager'
import { Vindue } from './dialoger'
import { Ordfelt } from './Ordfelt'

export interface Sidehjaelp { lager: Lager; fejl(e: unknown): void; besked(t: string, fortryd?: () => void): void; opdater(): void; gaa(s: string): void }
export const FARVER = ['#7353E8', '#FF8B5E', '#3E9BE8', '#E5566B', '#E3B02F', '#4DC58B', '#C65BCF', '#0FA3A3']
export const hver = (min: number) => (min < 60 ? `hvert ${min}. minut` : min === 60 ? 'hver time' : min % 60 ? `hver ${Math.floor(min / 60)}. time og ${min % 60} minutter` : `hver ${min / 60}. time`)

/** Kører til alle fund er vurderet efter de nye regler */
export async function vurderAlle(lager: Lager) { for (let i = 0; i < 400 && (await lager.omregn()) > 0; i++); }

const TOM: ProfilInd = { navn: '', beskrivelse: '', farve: FARVER[6], aktiv: true, erSted: false, stederFra: [], sprog: 'da', interval: 60, ord: [] }
export function Profilskaerm({ id, ...x }: Sidehjaelp & { id: number | null }) {
  const [alle, setAlle] = useState<ProfilFuld[] | null>(null), [v, setV] = useState<ProfilInd>(TOM), [andet, setAndet] = useState<{ personer: Personregel[]; relevans: Relevans; proeve: Proeve[] } | null>(null)
  const [fejl, setFejl] = useState(''), [i, setI] = useState(false), [slet, setSlet] = useState(false), [vis, setVis] = useState<'med' | 'fra'>('med')
  useEffect(() => {
    Promise.all([x.lager.profiler(), x.lager.personer(), x.lager.relevans(), x.lager.proeve()]).then(([p, personer, relevans, proeve]) => {
      setAlle(p); setAndet({ personer, relevans, proeve })
      const f = p.find(y => y.id === id); setV(f ?? { ...TOM, stederFra: p.filter(y => y.erSted && y.aktiv).map(y => y.id) })
    }, x.fejl)
  }, [id])
  const s = (a: Partial<ProfilInd>) => { setV(o => ({ ...o, ...a })); setFejl('') }
  const ord = (r: Ord['rolle']) => v.ord.filter(o => o.rolle === r), saet = (r: Ord['rolle']) => (l: Ord[]) => s({ ord: [...v.ord.filter(o => o.rolle !== r), ...l] })
  const steder = alle?.filter(p => p.erSted && p.id !== id) ?? []
  // Samme regler som scanningen, men i browseren, så det ikke bruger af kvoten
  const res = useMemo(() => {
    if (!alle || !andet) return null
    const mig = id ?? -1, regler = { profiler: [...alle.filter(p => p.id !== id), { ...v, id: mig, aktiv: true }], personer: andet.personer, ...andet.relevans, normalSvar: null }, k = goerKlar(regler), nu = new Date()
    const med: { p: Proeve; ord: string[] }[] = [], fra: Proeve[] = []
    for (const p of andet.proeve) { const m = vurder(k, { tekst: p.tekst, tid: p.tid, svar: null, reaktioner: null, delinger: null, manuel: p.manuel, sprog: p.sprog }, nu).match.filter(m => m.profil === mig); m.length ? med.push({ p, ord: m.map(y => y.ord) }) : fra.push(p) }
    const plan = (l: typeof regler.profiler) => soegeplan({ ...regler, profiler: l })
    return { med, fra, nu: plan(v.aktiv ? regler.profiler : regler.profiler.filter(p => p.id !== mig)), foer: plan(alle) }
  }, [v, alle, andet])
  if (!alle) return <p role="status" className="text-dim">Henter …</p>
  if (id !== null && !alle.some(p => p.id === id)) return <div className="kort px-6 py-11 text-center"><h2>Profilen findes ikke længere</h2><button className="kn mt-4" onClick={() => x.gaa('/')}>Til overblikket</button></div>
  const gem = async (som: number | null, p: ProfilInd, t: string) => {
    if (i) return; setI(true); setFejl('')
    try { await x.lager.gemProfil(som, p); await vurderAlle(x.lager); x.opdater(); x.besked(t); x.gaa(som === null ? '/' : '/profil/' + som) } catch (e) { setFejl((e as Error).message) } finally { setI(false) }
  }
  const brugtAf = alle.filter(p => id !== null && p.stederFra.includes(id))
  return (
    <>
      <h1>{id === null ? 'Ny søgeprofil' : v.navn || 'Søgeprofil'}</h1><p className="mt-1.5 text-dim">Et opslag bliver til et fund, når det opfylder reglerne her.</p>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <form className="kort grid gap-6 p-6 max-md:p-[18px]" onSubmit={e => { e.preventDefault(); gem(id, v, id === null ? 'Profilen er oprettet' : 'Profilen er gemt') }}>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]"><label className="font-semibold">Navn<input className="ind mt-1 !font-normal" maxLength={60} value={v.navn} onChange={e => s({ navn: e.target.value })} /></label>
            <div role="group" aria-label="Farve"><span className="mb-2 block font-semibold">Farve</span><div className="flex flex-wrap gap-2.5">{FARVER.map((f, n) => <button type="button" key={f} className="size-8 rounded-full" style={{ background: f, outline: v.farve.toLowerCase() === f.toLowerCase() ? '3px solid var(--ink)' : undefined, outlineOffset: 2 }} aria-label={`Farve ${n + 1}`} aria-pressed={v.farve.toLowerCase() === f.toLowerCase()} onClick={() => s({ farve: f })} />)}</div></div></div>
          <Ordfelt id="o1" label="Mindst ét af" hjaelp={v.erSted ? 'Byer og steder. Klik på et ord, hvis det kan betyde andre ting.' : 'Klik på et ord for at vælge, om det skal ramme hele ordet eller alle ord, der begynder sådan.'} ord={ord('mindst_et')} saet={saet('mindst_et')} rolle="mindst_et" flertydige />
          {v.erSted && <Ordfelt id="o2" label="Støtteord til flertydige ord" hjaelp='"Næstved" alene giver mest fodbold. Med et støtteord kommer det med.' ord={ord('stoette')} saet={saet('stoette')} rolle="stoette" farve="!bg-himmel" />}
          {!v.erSted && !!steder.length && <fieldset><legend className="font-semibold">Kun sammen med steder fra</legend><p className="mb-2 mt-0.5 text-[13px] text-dim">Vælger du ingen, tæller opslag fra hele landet med.</p>
            <div className="flex flex-wrap gap-2">{steder.map(p => <label key={p.id} className={`tag !min-h-10 cursor-pointer !px-3 ${v.stederFra.includes(p.id) ? '' : '!bg-felt'}`}><input type="checkbox" className="size-4 accent-[#7353E8]" checked={v.stederFra.includes(p.id)} onChange={e => s({ stederFra: e.target.checked ? [...v.stederFra, p.id] : v.stederFra.filter(y => y !== p.id) })} />{p.navn}</label>)}</div></fieldset>}
          <Ordfelt id="o3" label="Og også mindst ét af" hjaelp="Valgfrit. Så skal opslaget ramme begge lister." ord={ord('ogsaa')} saet={saet('ogsaa')} rolle="ogsaa" />
          <Ordfelt id="o4" label="Må ikke indeholde" hjaelp='Kun hele ord, medmindre du skriver en stjerne. "køb" rammer ikke "København".' ord={ord('ikke')} saet={saet('ikke')} rolle="ikke" farve="!bg-fersk" />
          <div className="grid gap-4 sm:grid-cols-2"><label className="font-semibold">Hvor tit?<select className="ind mt-1 !font-normal" value={Math.max(60, v.interval)} onChange={e => s({ interval: +e.target.value })}>{INTERVALLER.map(n => <option key={n} value={n}>{hver(n).replace('h', 'H')}</option>)}</select></label>
            <label className="font-semibold">Sprog<select className="ind mt-1 !font-normal" value={v.sprog} onChange={e => s({ sprog: e.target.value as 'da' | 'alle' })}><option value="da">Spring fremmede sprog over</option><option value="alle">Alle sprog</option></select></label></div>
          <div className="grid gap-2.5"><label className="flex items-start gap-2.5"><input type="checkbox" className="mt-1 size-4 accent-[#7353E8]" checked={v.erSted} disabled={!!brugtAf.length} onChange={e => s({ erSted: e.target.checked })} /><span>Ordene er steder<span className="block text-[13px] text-dim">{brugtAf.length ? `Bruges som område i ${brugtAf.map(p => p.navn).join(', ')}.` : 'Så kan andre profiler bruge dem som område, og de giver point for sted.'}</span></span></label>
            <label className="flex items-center gap-2.5"><input type="checkbox" className="size-4 accent-[#7353E8]" checked={v.aktiv} onChange={e => s({ aktiv: e.target.checked })} />Profilen er slået til</label></div>
          {fejl && <p role="alert" className="text-fejl">{fejl}</p>}
          <div className="flex flex-wrap gap-2"><button className="kn kn-p" disabled={i || !v.navn.trim() || !ord('mindst_et').length}>{i ? 'Gemmer og vurderer dine fund …' : 'Gem profil'}</button><button type="button" className="kn" onClick={() => x.gaa(id === null ? '/' : '/profil/' + id)}>Fortryd</button>
            {id !== null && <span className="ml-auto flex gap-2 max-md:ml-0"><button type="button" className="kn" disabled={i} onClick={() => gem(null, { ...v, navn: `${v.navn} (kopi)` }, 'Profilen er kopieret')}><Copy size={17} />Kopiér</button><button type="button" className="kn text-fejl" onClick={() => setSlet(true)}><Trash2 size={17} />Slet</button></span>}</div>
        </form>
        <aside className="grid gap-3.5">
          {res && <section className="kort p-5"><h2>Søgninger</h2><p className="mt-1.5 text-[14px]">{res.nu.length === res.foer.length ? `${res.nu.length} forskellige søgninger i alt.` : `${res.nu.length} forskellige søgninger i alt mod ${res.foer.length} nu.`} {res.nu.length > 0 && `De mest hyppige bliver kørt cirka ${hver(rundetid(res.nu))}.`}</p></section>}
          {res && <section className="kort p-5"><h2>Prøv profilen</h2><p className="mb-3 mt-1 text-[13px] text-dim">Kører på de {andet!.proeve.length} seneste fund, du allerede har. Det bruger ingen kvote.</p>
            {!andet!.proeve.length ? <p className="text-dim">Der er ingen fund at prøve på endnu.</p> : <>
              <div className="mb-1 flex gap-1.5" role="group" aria-label="Vis"><button type="button" className="chip" aria-pressed={vis === 'med'} onClick={() => setVis('med')}>Kommer med ({res.med.length})</button><button type="button" className="chip" aria-pressed={vis === 'fra'} onClick={() => setVis('fra')}>Sorteres fra ({res.fra.length})</button></div>
              <ul className="max-h-[520px] overflow-y-auto">{(vis === 'med' ? res.med.map(m => ({ p: m.p, t: m.ord.join(', ') })) : res.fra.map(p => ({ p, t: '' }))).slice(0, 60).map(({ p, t }) => <li key={p.id} className="flex gap-2.5 border-t border-kant py-2.5 text-[14px] first:border-0">{vis === 'med' ? <Check size={16} className="mt-0.5 flex-none text-lillatxt" aria-hidden /> : <X size={16} className="mt-0.5 flex-none text-dim" aria-hidden />}<span className="min-w-0"><span className="font-medium">{p.titel}</span>{t && <span className="block text-[13px] text-dim">{t}</span>}</span></li>)}</ul></>}</section>}
        </aside>
      </div>
      {slet && id !== null && <Vindue titel={`Slet ${v.navn}?`} luk={() => setSlet(false)}><p>Profilen og dens søgeord slettes. Dine fund bliver liggende, men mister profilens etiket.{brugtAf.length > 0 && ` ${brugtAf.map(p => p.navn).join(' og ')} bruger profilen som område og bliver slået fra, hvis der ikke er andre områder tilbage.`} Det kan ikke fortrydes.</p><div className="mt-5 flex gap-2"><button className="kn !bg-[#b92c3e] !text-white" disabled={i} onClick={async () => { setI(true); try { await x.lager.sletProfil(id); await vurderAlle(x.lager); x.opdater(); x.besked('Profilen er slettet'); x.gaa('/') } catch (e) { x.fejl(e); setI(false) } }}>Slet profilen</button><button className="kn" onClick={() => setSlet(false)}>Behold</button></div></Vindue>}
    </>
  )
}

const STOP = new Set('alle alt andre at den der det dette dem deres din dig efter eller end ere ikke ingen jeg kan kun man med meget men mere mig min nogen noget nok når nu ogsa også om op over sig sin skal som så til ud under var ved vil være været har havde her hos hvad hvis hvor hvorfor the and for bliver blevet blev fra lige kommer'.split(' '))
/** Lær af et fravalg: udeluk et ord eller en afsender */
export function Faerre({ fund, profiler, luk, ...x }: Sidehjaelp & { fund: import('../../faelles/typer').Fund; profiler: { id: number; navn: string }[]; luk(): void }) {
  const mine = profiler.filter(p => fund.match.some(m => m.profil === p.id)), ord = [...new Map([fund.tekst, fund.linkTitel].filter(Boolean).join(' ').split(/[^\p{L}\p{N}-]+/u).filter(o => o.length > 2 && !/^\d+$/.test(o) && !STOP.has(o.toLowerCase())).map(o => [o.toLowerCase(), o])).values()].slice(0, 40)
  const [o, setO] = useState<string[]>([]), [p, setP] = useState<number[]>(mine.map(p => p.id)), [afs, setAfs] = useState(false), [i, setI] = useState(false)
  const skift = <T,>(l: T[], y: T) => (l.includes(y) ? l.filter(z => z !== y) : [...l, y])
  return (
    <Vindue titel="Vis færre af den slags" luk={luk}>
      {!!mine.length && <><p className="mb-2 font-semibold">Hvilke ord gør opslaget uinteressant?</p><div className="flex flex-wrap gap-1.5">{ord.map(y => <button key={y} type="button" className={`tag !min-h-9 ${o.includes(y) ? '!bg-fersk' : '!bg-felt'}`} aria-pressed={o.includes(y)} onClick={() => setO(skift(o, y))}>{y}</button>)}</div>
        <p className="mb-2 mt-5 font-semibold">Udeluk ordene fra</p><div className="flex flex-wrap gap-2">{mine.map(y => <label key={y.id} className={`tag !min-h-10 cursor-pointer !px-3 ${p.includes(y.id) ? '' : '!bg-felt'}`}><input type="checkbox" className="size-4 accent-[#7353E8]" checked={p.includes(y.id)} onChange={() => setP(skift(p, y.id))} />{y.navn}</label>)}</div></>}
      {!fund.manuel && fund.afsenderHandle && <label className="mt-5 flex items-start gap-2.5 border-t border-kant pt-4"><input type="checkbox" className="mt-1 size-4 accent-[#7353E8]" checked={afs} onChange={e => setAfs(e.target.checked)} /><span>Vis aldrig mere fra {fund.afsenderNavn}<span className="block text-[13px] text-dim">Kan ændres under Integrationer.</span></span></label>}
      <button className="kn kn-p mt-5 w-full" disabled={i || (!(o.length && p.length) && !afs)} onClick={async () => {
        setI(true)
        try {
          if (o.length) { const alle = await x.lager.profiler(); for (const id of p) { const q = alle.find(y => y.id === id); if (q) await x.lager.gemProfil(id, { ...q, ord: [...q.ord, ...o.map(y => ({ ord: y, match: 'helt_ord' as const, rolle: 'ikke' as const }))] }) } }
          if (afs) await x.lager.ignorer(fund.id)
          await x.lager.aendr([fund.id], { status: 'irrelevant' }); if (o.length) await vurderAlle(x.lager)
          x.opdater(); x.besked('Det kommer du til at se mindre til'); luk()
        } catch (e) { x.fejl(e); setI(false) }
      }}>{i ? 'Gemmer …' : 'Gem og fjern fundet'}</button>
    </Vindue>
  )
}
