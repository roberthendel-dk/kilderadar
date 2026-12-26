import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Dialog, Tooltip } from 'radix-ui'
import { Archive, Bookmark, CalendarClock, ChartColumn, CheckCheck, Clock, Flag, FolderOpen, Inbox, LayoutDashboard, ListChecks, Menu, Moon, PanelRight, Pencil, Plug, Plus, RefreshCw, Route, SlidersHorizontal, Trash2, TrendingUp, Search, Settings, Sun, Users, X } from 'lucide-react'
import { ARKIVSTATUS, Brugerfejl, STATUSNAVN, type Aendring, type Filter, type Foer, type Fund, type Kilde, type Kildeside, type Overblik, type Spoergsmaal, type Visning } from '../faelles/typer'
import { mangler } from '../faelles/runde'
import { dag, hilsen, visDato } from '../faelles/tid'
import type { Lager } from './lager/lager'
import { apiLager, kald, vedLogud } from './lager/api'
import { sletDemo, startDemo } from './lager/demo'
import { Ikon, Logo, Maerke } from './dele/basis'
import { Kort, type Handlinger } from './dele/Kort'
import { Panel } from './dele/Panel'
import { Genveje, NytOpslag, Vindue } from './dele/dialoger'
import { Login } from './dele/Login'
import { Opsaetning, type Tema } from './dele/Opsaetning'
import { Kildeskaerm } from './dele/Kilder'
import { Personskaerm } from './dele/Personer'
import { Rundekort, useRunde, type Rundevalg } from './dele/Runde'
import { Platforme } from './dele/platforme'
import { Faerre, Profilskaerm, type Sidehjaelp } from './dele/Profil'
import { Integrationsskaerm, status } from './dele/Integrationer'
import { Relevansskaerm } from './dele/Relevans'
import { SagValg, Sagsside, Sagsskaerm } from './dele/Sager'
import { Statistikskaerm } from './dele/Statistik'
import { tagKopi } from './dele/Data'
import { visTid } from '../faelles/tid'

const husk = { hent: (k: string) => { try { return localStorage.getItem(k) } catch { return null } }, saet: (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch {} } }

export function Rod() {
  const [lager, setLager] = useState<Lager | null>(null), [t, setT] = useState<'henter' | 'ude' | 'ikke_sat_op' | 'net'>('henter'), [fejl, setFejl] = useState('')
  const demo = async () => { husk.saet('kr-demo', '1'); setLager(await startDemo()) }
  const session = async (stille = false) => {
    if (!stille) setT('henter')
    setFejl('')
    try { const s = await kald<{ tilstand: 'inde' | 'ude' | 'ikke_sat_op' }>('GET', 'session'); if (s.tilstand === 'inde') setLager(apiLager); else setT(s.tilstand) }
    catch (e) { if (e instanceof Brugerfejl && e.kode === 'net') setT('net'); else { setFejl((e as Error).message); setT('ude') } }
  }
  useEffect(() => {
    vedLogud.kald = () => { setLager(l => (l?.demo ? l : null)); setT('ude'); setFejl('Du er blevet logget ud. Log ind igen.') }
    if (__KUN_DEMO__ || husk.hent('kr-demo') === '1') demo(); else session()
  }, [])
  useEffect(() => {
    if (t !== 'net') return
    // Lige når nettet kommer, kan det første forsøg slå fejl. Derfor flere stille forsøg
    const igen = () => { if (navigator.onLine && !document.hidden) session(true) }, u = setInterval(igen, 5000)
    addEventListener('online', igen); document.addEventListener('visibilitychange', igen)
    return () => { clearInterval(u); removeEventListener('online', igen); document.removeEventListener('visibilitychange', igen) }
  }, [t])
  const slutDemo = async () => { await sletDemo(); husk.saet('kr-demo', null); setLager(null); if (__KUN_DEMO__) demo(); else session() }
  if (lager) return <Tooltip.Provider delayDuration={350}><App key={lager.demo ? 'demo' : 'server'} lager={lager} startDemo={demo} slutDemo={slutDemo} logUd={async alle => { await kald('POST', 'logud', { alle }).catch(() => {}); setLager(null); setT('ude'); setFejl('') }} /></Tooltip.Provider>
  if (t === 'henter') return <div className="min-h-dvh bg-nat" role="status" aria-label="Åbner Kilderadar" />
  if (t === 'net') return <main className="nat grid min-h-dvh place-items-center bg-nat p-5 text-white"><div className="w-full max-w-[400px]"><Logo /><h1 className="mt-9">Ingen forbindelse</h1><p className="mt-3 text-[#C9CADC]">Kilderadar kan ikke nå serveren. Dine fund og noter ligger der stadig. Appen prøver igen, når du er på nettet.</p><button className="kn mt-5 w-full !bg-lime !text-nat" onClick={() => session()}>Prøv igen</button></div></main>
  return <Login satOp={t === 'ude'} inde={() => setLager(apiLager)} demo={demo} fejl0={fejl} />
}

// Den rene demoudgave ligger på en fremmed adresse og bruger derfor # i stedet for stier
const laesSti = () => (__KUN_DEMO__ ? '/' + location.hash.slice(1).replace('-', '/') : location.pathname)
function useSti(): [string, (s: string) => void] {
  const [s, set] = useState(laesSti)
  useEffect(() => { const h = () => set(laesSti()); addEventListener('popstate', h); addEventListener('hashchange', h); return () => { removeEventListener('popstate', h); removeEventListener('hashchange', h) } }, [])
  return [s, useCallback(n => { if (__KUN_DEMO__) location.hash = n.slice(1).replace('/', '-'); else if (n !== location.pathname) history.pushState(null, '', n); set(n); scrollTo(0, 0) }, [])]
}

const SIDER: Record<string, [Visning, string]> = { '/': ['alle', ''], '/nye': ['nye', 'Nye fund'], '/doegn': ['doegn', 'Seneste døgn'], '/gemte': ['gemte', 'Gemte fund'], '/opfoelgning': ['opfoelgning', 'Til opfølgning'], '/arkiv': ['arkiv', 'Arkiv'] }
const TOMT: Partial<Record<Visning, [string, string]>> = {
  nye: ['Du er ajour', 'Der er ikke kommet nye fund siden dit sidste besøg.'], doegn: ['Intet det seneste døgn', 'Der er ikke registreret fund de seneste 24 timer.'],
  gemte: ['Ingen gemte fund', 'Tryk på bogmærket på et fund for at lægge det her.'], opfoelgning: ['Intet at følge op på', 'Tryk på flaget på et fund, eller sæt en dato i sidepanelet.'],
  arkiv: ['Arkivet er tomt', 'Her lander fund, du markerer som publiceret, irrelevant eller arkiveret.'], profil: ['Ingen fund i profilen', 'Der er ikke fundet noget, der passer til profilens søgeord.'],
  soeg: ['Ingen træffere', 'Prøv et kortere ord. Der søges i opslag, afsendere og dine egne noter.'],
}

interface Besked { t: string; fortryd?: () => void; fejl?: boolean }

function App({ lager, startDemo, slutDemo, logUd }: { lager: Lager; startDemo(): void; slutDemo(): void; logUd(alle: boolean): void }) {
  const [sti, gaa] = useSti(), [filter, setFilter] = useState<Filter>('alle'), [q, setQ] = useState(''), [soeg, setSoeg] = useState('')
  const [o, setO] = useState<Overblik | null>(null), [navn, setNavn] = useState('')
  const [liste, setListe] = useState<Fund[] | null>(null), [naeste, setNaeste] = useState<string | null>(null), [henter, setHenter] = useState(false), [hentefejl, setHentefejl] = useState('')
  const [panel, setPanel] = useState<{ id: number; note: boolean } | null>(null), [vindue, setVindue] = useState<'nyt' | 'genveje' | 'demo' | 'mere' | null>(null)
  const [ks, setKs] = useState<Kildeside | null>(null), [forum, setForum] = useState<string>()
  const [aktiv, setAktiv] = useState<number | null>(null), [valgte, setValgte] = useState<Set<number> | null>(null), [b, setB] = useState<Besked | null>(null)
  const [tema, setTemaR] = useState<Tema>(() => (husk.hent('kr-tema') as Tema) || 'system'), [side, setSide] = useState(() => husk.hent('kr-side') !== '0')
  const [scanner, setScanner] = useState<{ faerdig: number; ialt: number } | null>(null), [slet, setSlet] = useState<number[] | null>(null), [faerre, setFaerre] = useState<Fund | null>(null), [vist, setVist] = useState(0), [sagvalg, setSagvalg] = useState<number[] | null>(null), [ver, setVer] = useState(0), [kopiSenere, setKopiSenere] = useState(() => Number(husk.hent('kr-kopi-senere')) > Date.now())
  const soegefelt = useRef<HTMLInputElement>(null), tur = useRef(0), bt = useRef(0)

  const profilId = Number(sti.match(/^\/profil\/(\d+)$/)?.[1]) || undefined, profil = o?.profiler.find(p => p.id === profilId)
  const opsaetning = ['/indstillinger', '/kilder', '/personer', '/integrationer', '/relevans', '/sager', '/statistik'].includes(sti) || sti.startsWith('/soegeprofil/') || sti.startsWith('/sager/')
  const visning: Visning = soeg ? 'soeg' : profilId ? 'profil' : (SIDER[sti]?.[0] ?? 'alle')
  const spg = useMemo<Spoergsmaal>(() => ({ visning, filter, profil: profilId, q: soeg || undefined }), [visning, filter, profilId, soeg])

  const besked = useCallback((t: string, fortryd?: () => void, fejl?: boolean) => { clearTimeout(bt.current); setB({ t, fortryd, fejl }); bt.current = window.setTimeout(() => setB(null), fortryd || fejl ? 6000 : 2600) }, [])
  const fejl = useCallback((e: unknown) => { if (e instanceof Brugerfejl && e.kode === 'ude') return; if (!(e instanceof Brugerfejl)) console.error(e); besked(e instanceof Brugerfejl ? e.message : 'Noget gik galt. Prøv igen.', undefined, true) }, [besked])

  const hentO = useCallback(() => lager.overblik().then(setO, fejl), [lager])
  const hentK = useCallback(() => lager.kilder().then(setKs, fejl), [lager])
  const hent = useCallback(async () => {
    const n = ++tur.current; setHenter(true); setHentefejl('')
    try { const s = await lager.fund(spg); if (n === tur.current) { setListe(s.fund); setNaeste(s.naeste); setVist(0) } }
    catch (e) { if (n === tur.current) { setHentefejl(e instanceof Brugerfejl ? e.message : 'Fundene kunne ikke hentes.'); setListe([]); setNaeste(null) } }
    finally { if (n === tur.current) setHenter(false) }
  }, [lager, spg])
  const hentMere = async () => {
    const n = tur.current; setHenter(true)
    try { const s = await lager.fund({ ...spg, fra: naeste! }); if (n === tur.current) { setListe(l => [...(l ?? []), ...s.fund]); setNaeste(s.naeste) } } catch (e) { fejl(e) } finally { if (n === tur.current) setHenter(false) }
  }

  useEffect(() => { lager.besoeg().catch(() => {}).then(hentO); hentK(); lager.indstillinger().then(i => setNavn(i.navn), fejl) }, [lager])
  useEffect(() => { setListe(null); setValgte(null); setAktiv(null); if (!opsaetning || soeg) hent() }, [hent, opsaetning])
  useEffect(() => { const t = setTimeout(() => setSoeg(q.trim()), 280); return () => clearTimeout(t) }, [q])
  useEffect(() => { document.title = (o?.nye ? `(${o.nye}) ` : '') + 'Kilderadar' }, [o?.nye])
  // Kommer man tilbage til fanen efter et stykke tid, hentes der på ny
  useEffect(() => {
    let sidst = Date.now()
    const h = () => { if (document.visibilityState === 'visible' && Date.now() - sidst > 5 * 6e4) { sidst = Date.now(); lager.besoeg().catch(() => {}).then(hentO); hentK(); if (!opsaetning) hent() } }
    document.addEventListener('visibilitychange', h); return () => document.removeEventListener('visibilitychange', h)
  }, [hent, hentO, hentK, opsaetning])
  // Nye fund fra scanningen melder sig, uden at listen flytter sig, mens man læser
  const nyeste = useRef<number | null>(null)
  useEffect(() => {
    if (!o) return
    if (nyeste.current !== null && o.nye > nyeste.current) setVist(v => v + o.nye - nyeste.current!)
    nyeste.current = o.nye
  }, [o?.nye])
  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === 'visible') lager.overblik().then(setO, () => {}) }, 3 * 6e4); return () => clearInterval(t) }, [lager])

  const scan = useCallback(async () => {
    let nye = 0
    try {
      const { antal } = await lager.startScan(); setScanner({ faerdig: 0, ialt: antal })
      for (let i = 0; i < 150; i++) { const t = await lager.scanTrin(); nye += t.nye; setScanner({ faerdig: Math.max(0, antal - t.tilbage), ialt: antal }); if (t.fejl && !t.tilbage) throw new Brugerfejl(t.fejl); if (!t.tilbage) break }
      if (nye) await lager.moenstre().catch(() => {})
      besked((lager.demo ? 'Simuleret scanning: ' : '') + (nye ? (nye === 1 ? '1 nyt fund' : `${nye} nye fund`) : 'ingen nye fund').replace(/^./, c => (lager.demo ? c : c.toUpperCase())))
    } catch (e) { fejl(e) } finally { setScanner(null); if (nye) hent(); hentO() }
  }, [lager, hent, hentO, besked, fejl])
  const opdater = () => { hentO(); if (!opsaetning) hent() }

  useEffect(() => {
    husk.saet('kr-tema', tema)
    const m = matchMedia('(prefers-color-scheme: dark)'), s = () => { document.documentElement.dataset.tema = tema === 'moerk' || (tema === 'system' && m.matches) ? 'moerk' : 'lys' }
    s(); m.addEventListener('change', s); return () => m.removeEventListener('change', s)
  }, [tema])

  const til = (s: string, f: Filter = 'alle') => { setQ(''); setSoeg(''); setFilter(f); setVindue(null); gaa(s) }

  /** Retter listen med det samme, gemmer og ruller tilbage, hvis det fejler */
  const aendr = useCallback(async (ider: number[], a: Aendring, t: string) => {
    let foerListe: Fund[] | null = null
    const vaek = (f: Fund) => visning === 'arkiv' ? !ARKIVSTATUS.includes(f.status) : visning === 'gemte' ? !f.gemt : visning === 'opfoelgning' ? f.status !== 'opfoelgning' : visning !== 'soeg' && ARKIVSTATUS.includes(f.status)
    setListe(l => { foerListe = l; return l?.map(f => (ider.includes(f.id) ? { ...f, ...a } : f)).filter(f => !ider.includes(f.id) || !vaek(f)) ?? null })
    try {
      const foer: Foer[] = await lager.aendr(ider, a)
      besked(t, async () => { setB(null); try { await lager.gendan(foer); hent(); hentO() } catch (e) { fejl(e) } }); hentO()
    } catch (e) { setListe(foerListe); fejl(e) }
  }, [lager, visning, hent, hentO, besked, fejl])

  const kopier = useCallback(async (url: string) => {
    if (url.startsWith('demo:')) return setVindue('demo')
    try { await navigator.clipboard.writeText(url); besked('Linket er kopieret') } catch { besked('Browseren tillod ikke kopiering. Åbn opslaget, og kopiér adressen derfra.', undefined, true) }
  }, [besked])

  const h = useMemo<Handlinger>(() => ({
    aabn(f, note = false) {
      setAktiv(f.id); setPanel({ id: f.id, note })
      if (f.status === 'ulaest') { setListe(l => l?.map(x => (x.id === f.id ? { ...x, status: 'laest' } : x)) ?? null); lager.aendr([f.id], { status: 'laest' }).then(hentO, fejl) }
    },
    gem: f => aendr([f.id], { gemt: !f.gemt }, f.gemt ? 'Fjernet fra gemte' : 'Fundet er gemt'),
    flag: f => f.status === 'opfoelgning' ? aendr([f.id], { status: 'laest', opfoelgning: null }, 'Fjernet fra opfølgning') : aendr([f.id], { status: 'opfoelgning' }, 'Markeret til opfølgning'),
    irrelevant: f => f.status === 'irrelevant' ? aendr([f.id], { status: 'laest' }, 'Lagt tilbage i feedet') : aendr([f.id], { status: 'irrelevant' }, 'Markeret som irrelevant'),
    arkiver: f => f.status === 'arkiveret' ? aendr([f.id], { status: 'laest' }, 'Taget ud af arkivet') : aendr([f.id], { status: 'arkiveret' }, 'Fundet er arkiveret'),
    laest: f => aendr([f.id], { status: f.status === 'ulaest' ? 'laest' : 'ulaest' }, f.status === 'ulaest' ? 'Markeret som læst' : 'Markeret som ulæst'),
    kopier: f => kopier(f.url),
    slet: f => setSlet([f.id]),
    faerre: f => setFaerre(f),
    sag: f => setSagvalg([f.id]),
    vaelg: id => setValgte(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n }),
    demolink: lager.demo ? () => setVindue('demo') : null,
  }), [aendr, hentO, kopier, lager, fejl])

  const alleLaest = async () => {
    try { const foer = await lager.alleLaest(spg); if (!foer.length) return besked('Der er ingen ulæste fund her'); hent(); hentO(); besked(foer.length === 1 ? '1 fund er markeret som læst' : `${foer.length} fund er markeret som læst`, async () => { setB(null); await lager.gendan(foer).catch(fejl); hent(); hentO() }) } catch (e) { fejl(e) }
  }
  const flere = (a: Aendring, t: string) => { const i = [...valgte!]; if (i.length) { aendr(i, a, i.length === 1 ? `1 fund ${t}` : `${i.length} fund ${t}`); setValgte(null) } }

  const r = useRunde(ks, lager.demo)
  const v: Rundevalg = {
    demo: lager.demo,
    aabn(k: Kilde) { r.aabn(k.id); if (lager.demo && k.url.startsWith('demo:')) besked('Her ville kilden åbne i en ny fane. Den er opdigtet, så du kan gå videre.') },
    async svar(k, s) {
      r.aabn(null)
      // Vis svaret med det samme. Den næste kilde skal ikke vente på nettet
      setKs(x => x && { ...x, kilder: x.kilder.map(y => (y.id === k.id ? { ...y, idag: s } : y)) })
      try {
        const g = await lager.gennemgaa(k.id, s); hentK()
        besked(s === 'gennemgaaet' ? `${k.navn} er gennemgået` : `${k.navn} kommer igen i morgen`, async () => { setB(null); try { await lager.fortrydGennemgang(g.id, g.foer); await hentK(); r.aabn(k.id) } catch (e) { fejl(e) } })
      } catch (e) { fejl(e); hentK() }
    },
    gemOpslag(k) { setForum(k.type === 'Søgning' ? undefined : k.navn); setVindue('nyt') },
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || panel || vindue || slet || faerre || sagvalg || (e.target as HTMLElement).closest?.('input,textarea,select,[role=menu]')) return
      const l = liste ?? [], i = l.findIndex(f => f.id === aktiv), f = l[i], t = e.key.toLowerCase()
      const flyt = (n: number) => { const x = l[Math.max(0, Math.min(l.length - 1, n))]; if (x) { setAktiv(x.id); document.getElementById('fund-' + x.id)?.scrollIntoView({ block: 'nearest' }) } }
      if (t === 'j') flyt(i + 1); else if (t === 'k') flyt(i - 1)
      else if (t === '/') { e.preventDefault(); soegefelt.current?.focus() } else if (t === '?') setVindue('genveje'); else if (t === 'n') { e.preventDefault(); setVindue('nyt') }
      else if (t === 'escape') { setValgte(null); setAktiv(null) }
      else if (f && t === 'g') h.gem(f); else if (f && t === 'f') h.flag(f); else if (f && t === 'x') { h.irrelevant(f); const x = l[i + 1] ?? l[i - 1]; if (x) setAktiv(x.id) }
      else if (f && t === 'o') { const u = document.querySelector<HTMLElement>(`#fund-${f.id} h3 a, #fund-${f.id} h3 button`); u?.click() }
      else if (f && t === 'enter' && !(e.target as HTMLElement).closest?.('a,button')) { e.preventDefault(); h.aabn(f) }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [liste, aktiv, panel, vindue, slet, faerre, sagvalg, h])

  const filtre: [Filter, string][] = visning === 'arkiv'
    ? [['alle', 'Alle'], ...ARKIVSTATUS.map((s): [Filter, string] => [`s:${s}`, STATUSNAVN[s]])]
    : [['alle', 'Alle'], ['ulaeste', 'Ulæste'], ...(o?.platforme ?? []).map((p): [Filter, string] => [`p:${p}`, ks?.platforme.find(x => x.id === p)?.navn ?? p]), ...(o?.harManuel ? [['manuel', 'Tilføjet af dig'] as [Filter, string]] : []), ...(o?.harAktivitet ? [['aktivitet', 'Høj aktivitet'] as [Filter, string]] : []), ...(o?.harRelevans ? [['relevans', 'Høj relevans'] as [Filter, string]] : [])]

  const P = ({ s, ikon, t, n }: { s: string; ikon: ReactNode; t: string; n?: number }) => <button className="navpunkt" aria-current={!soeg && sti === s ? 'page' : undefined} onClick={() => til(s)}>{ikon}<span className="flex-1">{t}</span>{!!n && <span className="text-[13px] font-semibold tabular-nums">{n}</span>}</button>
  const hj: Sidehjaelp = { lager, fejl, besked, opdater, gaa: s => til(s) }
  const soegeprofil = sti.match(/^\/soegeprofil\/(ny|\d+)$/)?.[1], integration = o && status(o.scan), sagsid = Number(sti.match(/^\/sager\/(\d+)$/)?.[1]) || null
  const sh = { ...hj, demolink: h.demolink, ver, aabnFund: (id: number) => setPanel({ id, note: false }) }
  const menu = <>
    <h2 className="px-2.5 pb-1 pt-3.5 !text-[13px] !font-medium !tracking-normal text-[#A3A4BE]">Arbejdsplads</h2>
    <P s="/" ikon={<LayoutDashboard size={18} />} t="Overblik" /><P s="/nye" ikon={<Inbox size={18} />} t="Nye fund" n={o?.nye} /><P s="/gemte" ikon={<Bookmark size={18} />} t="Gemte fund" n={o?.gemte} />
    <P s="/opfoelgning" ikon={<Flag size={18} />} t="Til opfølgning" n={o?.opfoelgning} /><P s="/sager" ikon={<FolderOpen size={18} />} t="Sager" n={o?.forslag} /><P s="/kilder" ikon={<Route size={18} />} t="Manuelle kilder" n={ks ? ks.kilder.filter(k => mangler(k, dag(new Date()))).length : 0} /><P s="/personer" ikon={<Users size={18} />} t="Personer" /><P s="/arkiv" ikon={<Archive size={18} />} t="Arkiv" />
    {o && <><h2 className="px-2.5 pb-1 pt-3.5 !text-[13px] !font-medium !tracking-normal text-[#A3A4BE]">Søgeprofiler</h2>
      {o.profiler.map(p => <P key={p.id} s={'/profil/' + p.id} t={p.navn} n={p.ulaeste} ikon={<span className="prik mx-[5px]" style={{ background: p.farve, boxShadow: p.id === profilId ? '0 0 0 2px #fff' : undefined }} />} />)}<P s="/soegeprofil/ny" ikon={<Plus size={18} />} t="Opret søgeprofil" /></>}
    <h2 className="px-2.5 pb-1 pt-3.5 !text-[13px] !font-medium !tracking-normal text-[#A3A4BE]">Administration</h2>
    <P s="/statistik" ikon={<ChartColumn size={18} />} t="Statistik" /><P s="/integrationer" ikon={<Plug size={18} />} t="Integrationer" /><P s="/relevans" ikon={<SlidersHorizontal size={18} />} t="Relevans" /><P s="/indstillinger" ikon={<Settings size={18} />} t="Indstillinger" />
  </>
  const drift = <div className="mt-auto px-2.5 pt-5 text-[13px] text-[#A3A4BE]"><strong className="block text-[17px] font-semibold text-white">0,00 kr.</strong>Kører på gratisplaner<div className="mt-3 border-t border-[#33334F] pt-3">{navn}<br />Udviklet af RH · version 0.5</div></div>

  const tal: [string, string, number | undefined, string, ReactNode, string][] = [
    ['/nye', 'Nye fund', o?.nye, 'siden sidste besøg', <Inbox size={18} key="a" />, 'bg-lime text-nat'], ['/doegn', 'Seneste døgn', o?.doegn, 'fund på 24 timer', <Clock size={18} key="b" />, 'bg-kort border-kant'],
    ['/gemte', 'Gemte historier', o?.gemte, 'med bogmærke', <Bookmark size={18} key="c" />, 'bg-lav'], ['/opfoelgning', 'Til opfølgning', o?.opfoelgning, 'afventer dig', <Flag size={18} key="d" />, 'bg-fersk']]
  const tomDb = !!o && !o.harManuel && !o.platforme.length
  const tom = filter !== 'alle' ? ['Ingen fund med det filter', 'Vælg et andet filter for at se flere fund.'] : visning === 'alle' ? (tomDb ? ['Her er tomt endnu', 'Læg dine grupper og profiler på den manuelle runde, eller gem dit første opslag. Sæt Bluesky op under Integrationer, så finder appen også selv opslag.'] : ['Feedet er ryddet', 'Alle fund er behandlet. De ligger i arkivet.']) : TOMT[visning]!
  const forside = visning === 'alle' && !soeg, kommende = forside && !!o?.kommende.length, rundekort = forside && !!ks?.kilder.length, kolonne = forside && !!o

  return (<Platforme.Provider value={ks?.platforme ?? []}>
    <div className="md:grid md:grid-cols-[240px_minmax(0,1fr)]">
      <button onClick={() => document.getElementById('indhold')?.focus()} className="kn kn-p fixed left-3 top-3 z-[80] -translate-y-24 focus:translate-y-0">Gå til indhold</button>
      <nav className="nat sticky top-0 flex h-dvh flex-col gap-0.5 overflow-y-auto bg-nav px-3 pb-3.5 pt-5 text-[14px] text-[#D9D9E8] max-md:hidden" aria-label="Hovedmenu"><div className="px-2.5 pb-3"><Logo /></div>{menu}{drift}</nav>
      <div className="min-w-0">
        {lager.demo && <div className="flex flex-wrap items-center justify-center gap-x-4 bg-lilla px-4 py-1.5 text-[14px] font-medium text-white"><span>Demotilstand. Alle fund er opdigtede.</span>{!__KUN_DEMO__ && <button className="min-h-8 font-semibold underline underline-offset-[3px]" onClick={slutDemo}>Afslut og slet demodata</button>}</div>}
        <main id="indhold" tabIndex={-1} className="outline-none mx-auto w-full max-w-[1400px] px-7 pb-20 pt-5 max-md:px-4 max-md:pb-28 max-md:pt-3">
          <div className="mb-6 flex items-center gap-2 max-md:mb-4">
            <label className="flex h-[46px] min-w-0 max-w-[620px] flex-1 items-center gap-2.5 rounded-xl border border-kant bg-kort px-3.5 text-dim focus-within:border-lilla"><Search size={18} aria-hidden />
              <input ref={soegefelt} className="w-0 min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-dim placeholder:opacity-100" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { setQ(''); e.currentTarget.blur() } }} placeholder="Søg i fund og noter" aria-label="Søg i fund og noter" enterKeyHint="search" />
              {q && <button type="button" className="grid size-9 place-items-center" aria-label="Ryd søgning" onClick={() => { setQ(''); soegefelt.current?.focus() }}><X size={16} /></button>}</label>
            <span className="flex-1 max-md:hidden" />
            <Ikon t={document.documentElement.dataset.tema === 'moerk' ? 'Skift til lyst' : 'Skift til mørkt'} onClick={() => setTemaR(document.documentElement.dataset.tema === 'moerk' ? 'lys' : 'moerk')}>{tema === 'moerk' || (tema === 'system' && matchMedia('(prefers-color-scheme: dark)').matches) ? <Sun size={18} /> : <Moon size={18} />}</Ikon>
            <button className="kn kn-p flex-none max-md:!w-11 max-md:!px-0" onClick={() => setVindue('nyt')} aria-label="Gem et opslag"><Plus size={18} /><span className="max-md:hidden">Gem et opslag</span></button>
          </div>

          {(sti === '/kilder' || sti === '/personer') && !soeg ? (ks ? sti === '/kilder' ? <Kildeskaerm side={ks} r={r} v={v} lager={lager} hentK={hentK} fejl={fejl} besked={besked} /> : <Personskaerm side={ks} lager={lager} hentK={hentK} fejl={fejl} besked={besked} /> : <p role="status" className="text-dim">Henter …</p>) : soegeprofil && !soeg ? <Profilskaerm key={soegeprofil} id={soegeprofil === 'ny' ? null : +soegeprofil} {...hj} /> : sti === '/integrationer' && !soeg ? <Integrationsskaerm scan={scan} scanner={scanner} {...hj} /> : sagsid && !soeg ? <Sagsside key={sagsid} id={sagsid} {...sh} /> : sti === '/sager' && !soeg ? <Sagsskaerm {...sh} /> : sti === '/statistik' && !soeg ? <Statistikskaerm {...hj} /> : sti === '/relevans' && !soeg ? <Relevansskaerm {...hj} /> : opsaetning && !soeg ? <Opsaetning key={navn} lager={lager} navn={navn} setNavn={setNavn} tema={tema} setTema={setTemaR} fejl={fejl} besked={besked} logUd={logUd} startDemo={startDemo} slutDemo={slutDemo} kunDemo={__KUN_DEMO__} opdater={opdater} /> : <>
            {visning === 'alle' ? <>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div><h1>{hilsen()}{navn && `, ${navn}`} 👋</h1><p className="mt-1.5 text-dim">Her er de seneste fund fra dit dækningsområde.</p></div>
                {o?.scan.satOp && <div className="flex items-center gap-3.5 max-md:w-full max-md:justify-between"><span className="text-[13px] leading-snug text-dim">{o.scan.paaPause ? 'Scanningen er på pause' : <>Seneste scanning<br />{o.scan.seneste ? visTid(o.scan.seneste) : 'ikke endnu'}</>}</span><button className="kn kn-p" disabled={!!scanner || o.scan.paaPause} onClick={scan}><RefreshCw size={17} className={scanner ? 'animate-spin' : ''} />{scanner ? `${scanner.faerdig} af ${scanner.ialt}` : 'Scan nu'}</button></div>}</div>
              <div className="mb-5 grid grid-cols-4 gap-3 max-md:mb-3 max-md:gap-[7px]">{tal.map(([s, t, n, u, i, c]) => (
                <button key={s} onClick={() => til(s)} className={`rounded-[18px] border border-transparent px-[18px] py-4 transition-transform hover:-translate-y-0.5 max-md:rounded-[15px] max-md:px-2.5 max-md:pb-2 max-md:pt-[11px] ${c}`}>
                  <span className="flex justify-between text-[14px] font-medium max-md:min-h-[30px] max-md:text-[12px] max-md:leading-tight">{t}<span className="max-md:hidden">{i}</span></span>
                  <strong className="mb-0.5 mt-2.5 block text-[42px] font-bold leading-[1.1] tracking-[-0.04em] tabular-nums max-md:mb-0 max-md:mt-1 max-md:text-[30px]">{n ?? '–'}</strong><small className="text-[13px] max-md:hidden">{u}</small></button>))}</div>
            </> : <div className="mb-4">
              <h1 className="flex items-center gap-3">{visning === 'profil' && profil && <span className="prik !size-3.5" style={{ background: profil.farve }} />}{soeg ? `Søgning: ${soeg}` : profilId ? (profil?.navn ?? 'Søgeprofil') : SIDER[sti]?.[1] ?? 'Overblik'}{profil && !soeg && <button className="kn ml-auto !text-[15px] !tracking-normal" onClick={() => til('/soegeprofil/' + profil.id)}><Pencil size={16} />Ret profil</button>}</h1></div>}

            {forside && !!o?.forslag && <button className="kort mb-4 flex w-full items-center gap-3 px-5 py-3.5 transition-colors hover:border-lilla" onClick={() => til('/sager')}><FolderOpen size={20} className="flex-none text-lillatxt" aria-hidden /><span className="flex-1"><b className="font-semibold">{o.forslag === 1 ? '1 mulig historie' : `${o.forslag} mulige historier`}</b><span className="block text-[14px] text-dim">Flere uafhængige afsendere skriver om det samme.</span></span><span className="font-semibold text-lillatxt">Se</span></button>}
            {forside && !lager.demo && !!o && o.kopiDage >= 30 && !kopiSenere && <div className="kort mb-4 flex flex-wrap items-center gap-3 px-5 py-3.5"><span className="min-w-[200px] flex-1"><b className="font-semibold">Tid til en sikkerhedskopi</b><span className="block text-[14px] text-dim">Det er {o.kopiDage} dage siden sidst.</span></span><button className="kn kn-p" onClick={async () => { try { if (await tagKopi(lager)) besked('Sikkerhedskopien er hentet'); hentO() } catch (e) { fejl(e) } }}>Hent kopi</button><button className="kn" onClick={() => { husk.saet('kr-kopi-senere', String(Date.now() + 7 * 864e5)); setKopiSenere(true) }}>Om en uge</button></div>}
            {rundekort && <div className="mb-4 xl:hidden"><Rundekort r={r} v={v} til={() => til('/kilder')} /></div>}
            <div className={kolonne && side ? 'grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]' : ''}>
              <div className="min-w-0 max-w-[900px]">
                <div className="mb-3 flex items-center gap-1">
                  <div className="flex flex-1 gap-1.5 overflow-x-auto p-[3px] [scrollbar-width:none]" role="group" aria-label="Filtrér fund">{filtre.map(([k, t]) => <button key={k} className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{t}</button>)}</div>
                  <Ikon t="Vælg flere fund" aria-pressed={!!valgte} onClick={() => setValgte(v => (v ? null : new Set()))}><ListChecks size={18} /></Ikon>
                  {visning !== 'arkiv' && <Ikon t="Markér alle som læst" onClick={alleLaest}><CheckCheck size={18} /></Ikon>}
                  {kolonne && <span className="max-xl:hidden"><Ikon t={side ? 'Skjul højre kolonne' : 'Vis højre kolonne'} aria-pressed={side} onClick={() => { husk.saet('kr-side', side ? '0' : '1'); setSide(!side) }}><PanelRight size={18} /></Ikon></span>}
                </div>
                {valgte && <div className="nat sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-1.5 rounded-2xl bg-nat px-4 py-2.5 text-[14px] text-white">
                  <span className="mr-2 flex-1 font-semibold">{valgte.size === 1 ? '1 valgt' : `${valgte.size} valgt`}</span>
                  <button className="kn !bg-[#33334F]" onClick={() => setValgte(new Set(liste?.map(f => f.id)))}>Vælg alle viste</button>
                  {([['Læst', { status: 'laest' }, 'markeret som læst'], ['Gem', { gemt: true }, 'gemt'], ['Opfølgning', { status: 'opfoelgning' }, 'markeret til opfølgning'], ['Arkivér', { status: 'arkiveret' }, 'arkiveret'], ['Irrelevant', { status: 'irrelevant' }, 'markeret som irrelevant']] as [string, Aendring, string][]).map(([t, a, s]) => <button key={t} className="kn !bg-[#33334F]" disabled={!valgte.size} onClick={() => flere(a, s)}>{t}</button>)}
                  <button className="kn !bg-[#33334F]" disabled={!valgte.size} onClick={() => setSagvalg([...valgte])}>Saml i sag</button>
                  {visning === 'arkiv' && <button className="kn !bg-[#b92c3e]" disabled={!valgte.size} onClick={() => setSlet([...valgte])}><Trash2 size={16} />Slet for altid</button>}
                </div>}
                {vist > 0 && !valgte && <button className="kn kn-p mb-3 w-full" onClick={() => { setVist(0); hent(); scrollTo({ top: 0 }) }}>{vist === 1 ? 'Vis 1 nyt fund' : `Vis ${vist} nye fund`}</button>}
                <div aria-busy={henter} className="max-md:border-b max-md:border-kant">
                  {liste === null ? <div role="status" className="grid gap-3"><span className="sr-only">Henter fund</span>{[0, 1, 2].map(i => <div key={i} className="kort h-[180px] animate-pulse !border-transparent opacity-60" />)}</div>
                    : hentefejl ? <div className="kort px-6 py-11 text-center"><h2>Fundene kunne ikke hentes</h2><p className="mx-auto mb-4 mt-1.5 max-w-[46ch] text-dim">{hentefejl}</p><button className="kn kn-p" onClick={() => { hent(); hentO() }}>Prøv igen</button></div>
                    : liste.length ? liste.map(f => <Kort key={f.id} f={f} profiler={o?.profiler ?? []} h={h} aktiv={aktiv === f.id} valg={valgte ? valgte.has(f.id) : null} />)
                    : <div className="kort px-6 py-11 text-center"><h2>{tom[0]}</h2><p className="mx-auto mb-4 mt-1.5 max-w-[46ch] text-dim">{tom[1]}</p>
                      {filter !== 'alle' ? <button className="kn" onClick={() => setFilter('alle')}>Vis alle</button> : visning === 'alle' && tomDb ? <div className="flex flex-wrap justify-center gap-2"><button className="kn kn-p" onClick={() => setVindue('nyt')}>Gem et opslag</button>{!lager.demo && <button className="kn" onClick={startDemo}>Se demoen</button>}</div> : visning !== 'alle' && <button className="kn" onClick={() => til('/')}>Til overblikket</button>}</div>}
                </div>
                {naeste && !!liste?.length && <button className="kn mt-4 w-full" disabled={henter} onClick={hentMere}>{henter ? 'Henter …' : 'Vis flere fund'}</button>}
              </div>
              {kolonne && side && <aside className="grid gap-3.5 max-xl:hidden">{rundekort && <Rundekort r={r} v={v} til={() => til('/kilder')} />}
                {integration && <button className="kort block p-[18px] transition-colors hover:border-lilla" onClick={() => til('/integrationer')}><h2 className="mb-2.5">Bluesky-søgning</h2><span className="flex items-center gap-2.5 text-[14px]"><Maerke p="bluesky" /><span className="flex-1 leading-snug"><b className="font-semibold">Bluesky</b><span className="block text-[13px] text-dim">{!o!.scan.satOp ? 'Se, hvordan du sætter det op' : o!.scan.fejl ?? (o!.scan.seneste ? `Scannet ${visTid(o!.scan.seneste)}` : 'Venter på første scanning')}</span></span><span className="prik" style={{ background: integration.farve }} />{integration.t}</span></button>}
                {!!o!.emner.length && <section className="kort p-[18px]"><h2 className="mb-1">Seneste døgns emner</h2>{o!.emner.map(e => <button key={e.ord} className="flex w-full items-center justify-between border-t border-kant py-2.5 text-[14px] first-of-type:border-0" onClick={() => setQ(e.ord.replace(/\*$/, ''))}><span className="font-medium">{e.ord.replace(/\*$/, '').replace(/^./, c => c.toUpperCase())}</span><span className="text-dim">{e.antal} fund</span></button>)}</section>}
                {o!.scan.satOp && <section className="kort p-[18px]"><h2 className="mb-1 flex items-center gap-2"><TrendingUp size={18} aria-hidden />Usædvanlig stigning</h2>{o!.maaledage < 14 ? <p className="text-[14px] text-dim">Appen samler stadig data. Den har {o!.maaledage === 1 ? '1 dag' : `${o!.maaledage} dage`} og skal bruge 14 for at kende det normale.</p> : !o!.stigninger.length ? <p className="text-[14px] text-dim">Intet skiller sig ud ved seneste scanning.</p> : o!.stigninger.map(e => <button key={e.ord} className="block w-full border-t border-kant py-2.5 text-[14px] first-of-type:border-0" onClick={() => setQ(e.ord.replace(/\*$/, ''))}><span className="block font-medium">{e.ord.replace(/\*$/, '').replace(/^./, c => c.toUpperCase())}</span><span className="block text-[13px] text-dim">{e.slags === 'igen' ? `${e.nu} afsendere efter mindst 4 uger uden omtale` : `${e.nu} afsendere på et døgn mod normalt ${String(e.normalt).replace('.', ',')}`}</span></button>)}</section>}{kommende && <section className="kort p-[18px]"><h2 className="mb-1.5 flex items-center gap-2"><CalendarClock size={18} aria-hidden />Næste opfølgninger</h2>
                {o!.kommende.map(k => { const sen = visDato(k.dato), over = k.dato < dag(new Date()); return <button key={(k.sag ? 's' : 'f') + k.id} className="block w-full border-t border-kant py-3 first-of-type:border-0" onClick={() => (k.sag ? til('/sager/' + k.id) : setPanel({ id: k.id, note: false }))}><span className={`tag mb-1 ${over ? '!bg-fersk' : '!bg-himmel'}`}>{over ? `Skulle være sket ${sen}` : sen[0].toUpperCase() + sen.slice(1)}</span><span className="line-clamp-2 block text-[14px] font-medium leading-snug">{k.titel}</span></button> })}</section>}</aside>}
            </div></>}
        </main>
      </div>

      <nav className="nat fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 bg-nav px-1.5 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.5 text-[12px] text-[#C9CADC] md:hidden" aria-label="Bundmenu">
        {([[<LayoutDashboard size={19} key="1" />, 'Overblik', () => til('/'), !soeg && sti === '/'], [<Search size={19} key="2" />, 'Søg', () => { scrollTo(0, 0); soegefelt.current?.focus() }, !!soeg], [<Bookmark size={19} key="3" />, 'Gemte', () => til('/gemte'), !soeg && sti === '/gemte'], [<Flag size={19} key="4" />, 'Opfølgning', () => til('/opfoelgning'), !soeg && sti === '/opfoelgning'], [<Menu size={19} key="5" />, 'Mere', () => setVindue('mere'), false]] as [ReactNode, string, () => void, boolean][]).map(([i, t, k, a]) =>
          <button key={t} onClick={k} aria-current={a ? 'page' : undefined} className="grid min-h-[52px] justify-items-center gap-[3px] rounded-xl py-[7px] aria-[current=page]:bg-lime aria-[current=page]:font-semibold aria-[current=page]:text-nat">{i}{t}</button>)}
      </nav>
      {vindue === 'mere' && <Dialog.Root open onOpenChange={x => !x && setVindue(null)}><Dialog.Portal><Dialog.Overlay className="slor" /><Dialog.Content aria-describedby={undefined} className="nat fixed inset-x-0 bottom-0 z-[42] flex max-h-[85dvh] flex-col overflow-y-auto rounded-t-3xl bg-nav px-4 pb-8 pt-3 text-[15px] text-[#D9D9E8] outline-none"><div className="flex items-center justify-between"><Dialog.Title className="px-2.5 text-[20px] font-bold text-white">Mere</Dialog.Title><Dialog.Close className="grid size-11 place-items-center" aria-label="Luk"><X size={20} /></Dialog.Close></div>{menu}{drift}</Dialog.Content></Dialog.Portal></Dialog.Root>}
      {panel && <Panel key={panel.id} id={panel.id} startNote={panel.note} lager={lager} profiler={o?.profiler ?? []} aabnSag={i => { setPanel(null); til('/sager/' + i) }} luk={() => { setPanel(null); setVer(v => v + 1); lager.et(panel.id).then(d => setListe(l => l?.map(f => (f.id === d.fund.id ? d.fund : f)) ?? null), () => {}) }} aendret={hentO} fejl={fejl} kopier={kopier} demolink={h.demolink} />}
      {vindue === 'nyt' && <NytOpslag lager={lager} forum={forum} luk={() => { setVindue(null); setForum(undefined) }} gemt={(id, f) => { setVindue(null); setForum(undefined); besked(f ? 'Du havde allerede gemt opslaget. Her er det.' : 'Opslaget er gemt'); hent(); lager.moenstre().catch(() => {}).then(hentO); setPanel({ id, note: false }) }} />}
      {sagvalg && <SagValg ider={sagvalg} lager={lager} fejl={fejl} luk={() => setSagvalg(null)} gemt={(id, t) => { const n = sagvalg.length; setSagvalg(null); setValgte(null); besked(n === 1 ? `Lagt i ${t}` : `${n} opslag er samlet i ${t}`); hent(); hentO() }} />}
      {faerre && <Faerre fund={faerre} profiler={o?.profiler ?? []} luk={() => setFaerre(null)} {...hj} />}
      {slet && <Vindue titel={slet.length === 1 ? 'Slet fundet for altid?' : `Slet ${slet.length} fund for altid?`} luk={() => setSlet(null)}><p>Dine noter, kontakter, emneord og datoer slettes også, og opslaget forsvinder fra dine sager. Det kan ikke fortrydes.</p><div className="mt-5 flex gap-2"><button className="kn !bg-[#b92c3e] !text-white" onClick={async () => { const i = slet; setSlet(null); try { await lager.slet(i); setListe(l => l?.filter(f => !i.includes(f.id)) ?? null); setValgte(null); besked(i.length === 1 ? 'Fundet er slettet' : `${i.length} fund er slettet`); hentO() } catch (e) { fejl(e) } }}>Slet</button><button className="kn" onClick={() => setSlet(null)}>Behold</button></div></Vindue>}
      {vindue === 'genveje' && <Genveje luk={() => setVindue(null)} />}
      {vindue === 'demo' && <Vindue titel="Opslaget findes ikke" luk={() => setVindue(null)}><p>I demoen er alle opslag opdigtede, så der er ikke noget at åbne eller linke til. Med rigtige fund fører knappen direkte til originalen i en ny fane.</p><button className="kn kn-p mt-5" onClick={() => setVindue(null)}>Tilbage til demoen</button></Vindue>}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-7 z-[60] flex justify-center max-md:bottom-24">{b && <div className={`pointer-events-auto flex items-center gap-4 rounded-[14px] border px-[18px] py-3 text-[14px] text-white ${b.fejl ? 'border-[#c9586a] bg-[#4a1822]' : 'border-[#44446a] bg-nat'}`}><span>{b.t}</span>{b.fortryd && <button className="min-h-7 font-semibold text-lime" onClick={b.fortryd}>Fortryd</button>}</div>}</div>
    </div></Platforme.Provider>
  )
}
