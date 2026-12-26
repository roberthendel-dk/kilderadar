import { useEffect, useState } from 'react'
import { ArrowLeft, ExternalLink, FileSpreadsheet, FolderPlus, Link, Plus, Trash2, X } from 'lucide-react'
import { ARKIVSTATUS, SAGSSTATUSSER, STATUSNAVN, type Forslag, type Fund, type Sag, type Sagsdetalje, type Sagsside as Side, type Sagsstatus } from '../../faelles/typer'
import { TIMEVALG } from '../../faelles/moenstre'
import { titel } from '../../faelles/tekst'
import { dag, visDato, visTid } from '../../faelles/tid'
import { Kontakter, Noter } from './Arbejde'
import { Ikon, Maerke } from './basis'
import { eksporter } from './Data'
import { Vindue } from './dialoger'
import { Afsender, Ud } from './Kort'
import type { Sidehjaelp } from './Profil'

const og = (l: string[]) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' og ' + l.at(-1))
const antal = (n: number, en: string, flere: string) => `${n} ${n === 1 ? en : flere}`
const timer = (t: number) => (t % 24 || t < 24 ? `${t} timer` : t === 24 ? '1 døgn' : `${t / 24} døgn`)
export const forslagstitel = (f: Forslag) => `${f.steder[0]}: ${f.emner[0]}`

type Hjaelp = Sidehjaelp & { demolink: (() => void) | null; aabnFund(id: number): void; /** Tæller op, når et fund er ændret i sidepanelet */ ver: number }

function Raekke({ f, demolink, aabnFund, note, handling }: { f: Fund; note?: string; handling?: React.ReactNode } & Pick<Hjaelp, 'demolink' | 'aabnFund'>) {
  return <li className="flex items-start gap-3 border-t border-kant py-3 first:border-0"><Maerke p={f.platform} />
    <button className="min-w-0 flex-1" onClick={() => aabnFund(f.id)}><span className="block text-[13px] text-dim"><b className="font-semibold text-ink"><Afsender f={f} /></b> {visTid(f.offentliggjort ?? f.registreret)}</span><span className="line-clamp-2 block font-medium leading-snug underline-offset-[3px] hover:underline">{titel(f)}</span>{note && <span className="block text-[13px] text-dim">{note}</span>}</button>
    {!f.slettet && <Ud href={f.url} demo={demolink} className="ik" label="Åbn originalopslaget"><ExternalLink size={18} /></Ud>}{handling}</li>
}

/** Vælg en sag, eller opret en ny */
export function SagValg({ ider, forslag, start, luk, gemt, ...x }: { ider: number[]; forslag?: Forslag; start?: string; luk(): void; gemt(id: number, titel: string): void } & Pick<Sidehjaelp, 'lager' | 'fejl'>) {
  const [l, setL] = useState<Sag[] | null>(null), [t, setT] = useState(start ?? ''), [i, setI] = useState(false)
  useEffect(() => { x.lager.sager().then(s => setL(s.sager.filter(y => !ARKIVSTATUS.includes(y.status))), e => { x.fejl(e); setL([]) }) }, [])
  const gem = async (fn: () => Promise<[number, string]>) => { if (i) return; setI(true); try { gemt(...(await fn())) } catch (e) { x.fejl(e) } finally { setI(false) } }
  return <Vindue titel={ider.length === 1 ? 'Læg i en sag' : `Saml ${ider.length} opslag i en sag`} luk={luk}>
    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (t.trim()) gem(async () => [await x.lager.nySag({ titel: t, ider, forslag: forslag?.id }), t.trim()]) }}><input className="ind" autoFocus maxLength={200} placeholder="Titel på en ny sag" aria-label="Titel på en ny sag" value={t} onChange={e => setT(e.target.value)} /><button className="kn kn-p flex-none" disabled={i || !t.trim()}>Opret sag</button></form>
    {l === null ? <p role="status" className="mt-4 text-dim">Henter dine sager …</p> : !!l.length && <><h3 className="mb-1 mt-5">Eller vælg en sag</h3><ul className="max-h-[300px] overflow-y-auto">{l.map(s => <li key={s.id} className="border-t border-kant first:border-0"><button className="flex min-h-12 w-full items-center justify-between gap-3 py-2 hover:underline" disabled={i} onClick={() => gem(async () => { await x.lager.laegISag(s.id, ider, forslag?.id); return [s.id, s.titel] })}><span className="min-w-0 truncate font-medium">{s.titel}</span><span className="flex-none text-[13px] text-dim">{antal(s.antalFund, 'opslag', 'opslag')}</span></button></li>)}</ul></>}
  </Vindue>
}

function Forslagskort({ f, g, afvis, saml, ...x }: { f: Forslag; g: Side['graenser']; afvis(): void; saml(til?: { id: number; titel: string }): void } & Pick<Hjaelp, 'demolink' | 'aabnFund'>) {
  const [alle, setAlle] = useState(false), vist = alle ? f.fund : f.fund.slice(0, 4), platforme = new Set(f.fund.map(y => y.platform)).size
  return <article className="kort mb-3 p-5 max-md:p-[18px]"><h3 className="!text-[19px]">{forslagstitel(f)}</h3>
    <p className="mt-1 max-w-[70ch]">{f.fund.length} opslag fra {f.uafhaengige} uafhængige afsendere{platforme > 1 && ` på ${platforme} platforme`} nævner {og(f.steder.slice(0, 2))} sammen med {og(f.emner.slice(0, 3))} inden for {timer(g.timer)}.</p>
    <ul className="mt-3">{vist.map(y => <Raekke key={y.id} f={y} {...x} note={f.kopier.includes(y.id) ? 'Næsten samme tekst eller link som et tidligere opslag. Tæller ikke som en ny kilde.' : f.sag && y.sager.some(s => s.id === f.sag!.id) ? `Ligger i sagen ${f.sag.titel}` : undefined} />)}</ul>
    {f.fund.length > 4 && <button className="kn !min-h-10 mt-1" onClick={() => setAlle(!alle)}>{alle ? 'Vis færre' : `Vis alle ${f.fund.length} opslag`}</button>}
    <div className="mt-4 flex flex-wrap gap-2">{f.sag ? <><button className="kn kn-p" onClick={() => saml(f.sag!)}>Føj til {f.sag.titel}</button><button className="kn" onClick={() => saml()}>Vælg en anden sag</button></> : <button className="kn kn-p" onClick={() => saml()}><FolderPlus size={18} />Saml i sag</button>}<button className="kn" onClick={afvis}>Afvis</button></div>
  </article>
}

export function Sagsskaerm(x: Hjaelp) {
  const [s, setS] = useState<Side | null>(null), [valg, setValg] = useState<Forslag | null>(null), [ny, setNy] = useState<string | null>(null), [g, setG] = useState<Side['graenser'] | null>(null), [i, setI] = useState(false)
  const hent = () => x.lager.sager().then(y => { setS(y); setG(y.graenser) }, x.fejl)
  useEffect(() => { hent() }, [x.ver])
  if (!s || !g) return <p role="status" className="text-dim">Henter …</p>
  const afvis = async (f: Forslag) => {
    setS({ ...s, forslag: s.forslag.filter(y => y.id !== f.id) })
    try { await x.lager.saetForslag(f.id, 'afvist'); x.opdater(); x.besked('Forslaget er afvist', async () => { try { await x.lager.saetForslag(f.id, 'ny'); await hent(); x.opdater(); x.besked('Forslaget er tilbage') } catch (e) { x.fejl(e) } }) } catch (e) { x.fejl(e); hent() }
  }
  const saml = async (f: Forslag, til?: { id: number; titel: string }) => {
    if (!til) return setValg(f)
    try { await x.lager.laegISag(til.id, f.fund.map(y => y.id), f.id); x.opdater(); x.besked(`Lagt i ${til.titel}`); x.gaa('/sager/' + til.id) } catch (e) { x.fejl(e) }
  }
  const aktive = s.sager.filter(y => !ARKIVSTATUS.includes(y.status)), gamle = s.sager.filter(y => ARKIVSTATUS.includes(y.status)), i0 = dag(new Date())
  const kort = (y: Sag) => <li key={y.id}><button className="kort mb-3 block w-full px-5 py-4 transition-colors hover:border-lilla" onClick={() => x.gaa('/sager/' + y.id)}><span className="flex items-start justify-between gap-3"><span className="text-[17px] font-semibold leading-snug">{y.titel}</span><span className="flex flex-none gap-1">{y.platforme.slice(0, 4).map(p => <Maerke key={p} p={p} />)}</span></span>
    <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[14px] text-dim"><span className="tag !bg-himmel text-ink">{STATUSNAVN[y.status]}</span>{y.opfoelgning && <span className={`tag text-ink ${y.opfoelgning < i0 ? '!bg-fersk' : '!bg-felt'}`}>{y.opfoelgning < i0 ? `Skulle være fulgt op ${visDato(y.opfoelgning)}` : `Følg op ${visDato(y.opfoelgning)}`}</span>}<span>{y.antalFund} opslag</span><span>{antal(y.antalNoter, 'note', 'noter')}</span></span></button></li>
  return <div className="max-w-[900px]">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><h1>Sager</h1><p className="mt-1.5 max-w-[60ch] text-dim">Saml opslag, noter og kontakter om den samme historie.</p></div><button className="kn kn-p" onClick={() => setNy('')}><Plus size={18} />Opret sag</button></div>
    <section className="mt-7"><h2 className="mb-1">Mulige historier</h2><p className="mb-3 max-w-[66ch] text-[14px] text-dim">Appen har set et mønster i opslagene. Den ved ikke, om det passer, og om afsenderne kender hinanden.</p>
      {s.forslag.length ? s.forslag.map(f => <Forslagskort key={f.id} f={f} g={s.graenser} afvis={() => afvis(f)} saml={til => saml(f, til)} {...x} />) : <div className="kort px-6 py-8 text-center"><h3>Ingen forslag lige nu</h3><p className="mx-auto mt-1.5 max-w-[52ch] text-dim">Der kommer et forslag, når mindst {s.graenser.afsendere} uafhængige afsendere nævner det samme sted og emne inden for {timer(s.graenser.timer)}.</p></div>}
      <details className="mt-1 text-[14px]"><summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-[3px]">Ret grænserne for forslag</summary>
        <form className="kort flex flex-wrap items-end gap-3 p-4" onSubmit={async e => { e.preventDefault(); setI(true); try { await x.lager.gemGraenser(g); await hent(); x.opdater(); x.besked('Grænserne er gemt') } catch (e) { x.fejl(e) } finally { setI(false) } }}>
          <label>Mindst så mange afsendere<select className="ind mt-1" value={g.afsendere} onChange={e => setG({ ...g, afsendere: +e.target.value })}>{[2, 3, 4, 5, 6, 8, 10].map(n => <option key={n}>{n}</option>)}</select></label>
          <label>Inden for<select className="ind mt-1" value={g.timer} onChange={e => setG({ ...g, timer: +e.target.value })}>{TIMEVALG.map(n => <option key={n} value={n}>{timer(n)}</option>)}</select></label><button className="kn kn-p" disabled={i || (g.afsendere === s.graenser.afsendere && g.timer === s.graenser.timer)}>Gem</button></form></details></section>
    <section className="mt-7"><h2 className="mb-3">Dine sager</h2>{aktive.length ? <ul>{aktive.map(kort)}</ul> : <div className="kort px-6 py-8 text-center"><h3>Ingen åbne sager</h3><p className="mx-auto mt-1.5 max-w-[52ch] text-dim">Opret en sag her, eller vælg "Læg i en sag" under de tre prikker på et fund.</p></div>}</section>
    {!!gamle.length && <section className="mt-6"><h2 className="mb-3">Afsluttede</h2><ul>{gamle.map(kort)}</ul></section>}
    {valg && <SagValg ider={valg.fund.map(f => f.id)} forslag={valg} start={forslagstitel(valg)} lager={x.lager} fejl={x.fejl} luk={() => setValg(null)} gemt={(id, t) => { setValg(null); x.opdater(); x.besked(`Samlet i ${t}`); x.gaa('/sager/' + id) }} />}
    {ny !== null && <Vindue titel="Opret sag" luk={() => setNy(null)}><form className="grid gap-4" onSubmit={async e => { e.preventDefault(); if (!ny.trim()) return; try { const id = await x.lager.nySag({ titel: ny }); setNy(null); x.opdater(); x.gaa('/sager/' + id) } catch (e) { x.fejl(e) } }}><label className="font-semibold">Titel<input autoFocus className="ind mt-1 !font-normal" maxLength={200} value={ny} onChange={e => setNy(e.target.value)} /></label><button className="kn kn-p" disabled={!ny.trim()}>Opret sag</button></form></Vindue>}
  </div>
}

export function Sagsside({ id, ...x }: Hjaelp & { id: number }) {
  const [d, setD] = useState<Sagsdetalje | null>(null), [t, setT] = useState(''), [slet, setSlet] = useState(false)
  const hent = () => x.lager.sag(id).then(y => { setD(y); setT(y.sag.titel) }, e => { x.fejl(e); x.gaa('/sager') })
  useEffect(() => { hent() }, [id, x.ver])
  if (!d) return <p role="status" className="text-dim">Henter …</p>
  const s = d.sag, ejer = { sag: id }, aendret = x.opdater
  const ret = async (a: { titel?: string; status?: Sagsstatus; opfoelgning?: string | null }) => { const foer = d; setD({ ...d, sag: { ...s, ...a } }); try { await x.lager.retSag(id, a); x.opdater() } catch (e) { setD(foer); setT(foer.sag.titel); x.fejl(e) } }
  const gemTitel = () => { const n = t.trim(); if (!n) setT(s.titel); else if (n !== s.titel) ret({ titel: n }) }
  const links = async () => {
    const l = d.fund.filter(f => !f.slettet); if (l.some(f => f.url.startsWith('demo:'))) return x.demolink?.()
    try { await navigator.clipboard.writeText(l.map(f => `${titel(f)}\n${f.url}`).join('\n\n')); x.besked(l.length === 1 ? 'Linket er kopieret' : `${l.length} links er kopieret`) } catch { x.fejl(new Error('Udklipsholderen er spærret')) }
  }
  const ud = async (f: Fund) => {
    try { await x.lager.tagUdAfSag(id, [f.id]); await hent(); x.opdater(); x.besked('Taget ud af sagen', async () => { try { await x.lager.laegISag(id, [f.id]); await hent(); x.opdater(); x.besked('Lagt tilbage i sagen') } catch (e) { x.fejl(e) } }) } catch (e) { x.fejl(e) }
  }
  return <div className="max-w-[1180px]">
    <button className="kn !min-h-10 mb-4" onClick={() => x.gaa('/sager')}><ArrowLeft size={17} />Alle sager</button>
    <h1 className="sr-only">{s.titel}</h1>
    <textarea aria-label="Sagens titel" rows={1} maxLength={200} className="-mx-2 block w-[calc(100%+16px)] resize-none rounded-xl bg-transparent px-2 py-1 text-[32px] font-bold leading-[1.15] tracking-[-0.028em] outline-none [field-sizing:content] hover:bg-felt focus:bg-kort focus:outline-[3px] focus:outline-lilla max-md:text-[28px]" value={t} onChange={e => setT(e.target.value.replace(/\n/g, ' '))} onBlur={gemTitel} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } if (e.key === 'Escape') setT(s.titel) }} />
    <div className="mt-4 flex flex-wrap items-end gap-3 text-[13px] text-dim"><label className="grid">Status<select className="ind mt-1 !w-auto" value={s.status} onChange={e => ret({ status: e.target.value as Sagsstatus })}>{SAGSSTATUSSER.map(y => <option key={y} value={y}>{STATUSNAVN[y]}</option>)}</select></label>
      <label className="grid">Følg op<input type="date" className="ind mt-1 !w-auto" value={s.opfoelgning ?? ''} onChange={e => { const v = e.target.value || null; if (!v || /^20\d\d-/.test(v)) ret({ opfoelgning: v }) }} /></label><button className="kn text-[15px] text-ink" disabled={!d.fund.some(f => !f.slettet)} onClick={links}><Link size={17} />Kopiér alle links</button><button className="kn text-[15px] text-ink" onClick={async () => { try { x.besked(await eksporter(x.lager, 'xlsx', true, { id, titel: s.titel })) } catch (e) { x.fejl(e) } }}><FileSpreadsheet size={17} />Excel</button><button className="kn text-[15px] text-fejl" onClick={() => setSlet(true)}><Trash2 size={17} />Slet sagen</button></div>
    <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <section className="kort p-5 max-md:p-[18px]"><h2>{d.fund.length === 1 ? '1 opslag' : `${d.fund.length} opslag`}</h2>{d.fund.length ? <ul className="mt-2">{d.fund.map(f => <Raekke key={f.id} f={f} {...x} handling={<Ikon t="Tag ud af sagen" onClick={() => ud(f)}><X size={17} /></Ikon>} />)}</ul> : <p className="mt-2 text-dim">Der er ingen opslag endnu. Vælg "Læg i en sag" under de tre prikker på et fund.</p>}</section>
      <div className="grid gap-3.5"><div className="kort p-5 max-md:p-[18px]"><Noter key={'n' + id} ejer={ejer} lager={x.lager} aendret={aendret} fejl={x.fejl} noter={d.noter} saet={fn => setD(y => y && { ...y, noter: fn(y.noter) })} /></div>
        <div className="kort p-5 max-md:p-[18px]"><Kontakter ejer={ejer} lager={x.lager} aendret={aendret} fejl={x.fejl} kontakter={d.kontakter} saet={fn => setD(y => y && { ...y, kontakter: fn(y.kontakter) })} /></div></div></div>
    {slet && <Vindue titel="Slet sagen?" luk={() => setSlet(false)}><p>Sagens noter og kontakter slettes. Opslagene bliver liggende i appen. Det kan ikke fortrydes.</p><div className="mt-5 flex gap-2"><button className="kn !bg-[#b92c3e] !text-white" onClick={async () => { try { await x.lager.sletSag(id); x.opdater(); x.besked('Sagen er slettet'); x.gaa('/sager') } catch (e) { x.fejl(e) } }}>Slet sagen</button><button className="kn" onClick={() => setSlet(false)}>Behold</button></div></Vindue>}
  </div>
}
