import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import type { Ejer, Kontakt, KontaktInd, Note } from '../../faelles/typer'
import { visTid } from '../../faelles/tid'
import type { Lager } from '../lager/lager'
import { Ikon } from './basis'

interface Faelles { ejer: Ejer; lager: Lager; aendret(): void; fejl(e: unknown): void }
const useGem = ({ aendret, fejl }: Faelles) => {
  const [i, setI] = useState(false)
  return [i, async (fn: () => Promise<void>) => { if (i) return; setI(true); try { await fn(); aendret() } catch (e) { fejl(e) } finally { setI(false) } }] as const
}
const kladdeNoegle = (l: Lager, e: Ejer) => `kr-kladde-${l.demo ? 'd' : 's'}-${'sag' in e ? 'sag' + e.sag : e.fund}`

export function Noter({ noter, saet, start, ...x }: Faelles & { noter: Note[]; saet(fn: (n: Note[]) => Note[]): void; start?: boolean }) {
  const k = kladdeNoegle(x.lager, x.ejer), felt = useRef<HTMLTextAreaElement>(null), [i, gem] = useGem(x)
  const [note, setNote] = useState(() => { try { return sessionStorage.getItem(k) ?? '' } catch { return '' } })
  const [ret, setRet] = useState<{ id: number; t: string } | null>(null), [slet, setSlet] = useState<number | null>(null)
  useEffect(() => { if (start) felt.current?.focus() }, [])
  // Kladden overlever, hvis panelet eller fanen lukkes ved et uheld
  useEffect(() => { try { note ? sessionStorage.setItem(k, note) : sessionStorage.removeItem(k) } catch {} }, [note])
  const gemNote = () => note.trim() && gem(async () => { const n = await x.lager.nyNote(x.ejer, note); saet(l => [n, ...l]); setNote('') })
  const cmd = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); fn() } }
  return <section><h2 className="mb-3">Noter</h2>
    <textarea ref={felt} className="ind" value={note} onChange={e => setNote(e.target.value)} onKeyDown={cmd(gemNote)} placeholder="Hvem skal du ringe til? Hvad mangler du at få bekræftet?" aria-label="Ny note" />
    {note.trim() && <button className="kn kn-p mt-2" disabled={i} onClick={gemNote}>Gem note</button>}
    <ul className="mt-2">{noter.map(n => (
      <li key={n.id} className="border-t border-kant py-3 first:border-0">
        {ret?.id === n.id ? <>
          <textarea autoFocus className="ind" value={ret.t} aria-label="Ret note" onChange={e => setRet({ id: n.id, t: e.target.value })} />
          <div className="mt-2 flex gap-2"><button className="kn kn-p" disabled={i || !ret.t.trim()} onClick={() => gem(async () => { const r = await x.lager.retNote(n.id, ret.t); saet(l => l.map(y => (y.id === n.id ? r : y))); setRet(null) })}>Gem note</button><button className="kn" onClick={() => setRet(null)}>Fortryd</button></div>
        </> : <>
          <p className="whitespace-pre-line break-words">{n.tekst}</p>
          <div className="flex items-center text-[13px] text-dim"><span className="flex-1">{visTid(n.oprettet)}{n.aendret !== n.oprettet && ', rettet'}</span>
            {slet === n.id ? <><button className="kn !min-h-10 !bg-[#b92c3e] !text-white" onClick={() => gem(async () => { await x.lager.sletNote(n.id); saet(l => l.filter(y => y.id !== n.id)); setSlet(null) })}>Slet noten</button><button className="kn ml-2 !min-h-10" onClick={() => setSlet(null)}>Behold</button></>
              : <><Ikon t="Ret note" onClick={() => setRet({ id: n.id, t: n.tekst })}><Pencil size={16} /></Ikon><Ikon t="Slet note" onClick={() => setSlet(n.id)}><Trash2 size={16} /></Ikon></>}
          </div></>}
      </li>))}</ul>
  </section>
}

const TOM: KontaktInd = { navn: '', rolle: '', telefon: '', mail: '' }
export function Kontakter({ kontakter, saet, ...x }: Faelles & { kontakter: Kontakt[]; saet(fn: (n: Kontakt[]) => Kontakt[]): void }) {
  const [v, setV] = useState<(KontaktInd & { id?: number }) | null>(null), [slet, setSlet] = useState<number | null>(null), [i, gem] = useGem(x)
  const felt = (k: 'navn' | 'rolle' | 'telefon' | 'mail', t: string, type = 'text') => <label className="text-[13px] text-dim">{t}<input className="ind mt-1" type={type} maxLength={200} autoFocus={k === 'navn'} autoComplete="off" value={v![k] ?? ''} onChange={e => setV({ ...v!, [k]: e.target.value })} /></label>
  return <section><div className="mb-1 flex items-center justify-between"><h2>Kontakter</h2>{!v && <button className="kn !min-h-10" onClick={() => setV(TOM)}><Plus size={16} />Tilføj kontakt</button>}</div>
    {v && <form className="mb-2 grid gap-3 rounded-2xl bg-felt p-4" onSubmit={e => { e.preventDefault(); gem(async () => { const { id, ...k } = v; if (id) { const r = await x.lager.retKontakt(id, k); saet(l => l.map(y => (y.id === id ? r : y))) } else { const n = await x.lager.nyKontakt(x.ejer, k); saet(l => [...l, n]) } setV(null) }) }}>
      <div className="grid gap-3 sm:grid-cols-2">{felt('navn', 'Navn')}{felt('rolle', 'Rolle')}{felt('telefon', 'Telefon', 'tel')}{felt('mail', 'Mail', 'email')}</div>
      <p className="text-[13px] text-dim">Skriv ikke kilder her, som skal beskyttes. Oplysningerne er ikke krypteret i databasen.</p>
      <div className="flex gap-2"><button className="kn kn-p" disabled={i || !v.navn.trim()}>Gem kontakt</button><button type="button" className="kn !bg-kort" onClick={() => setV(null)}>Fortryd</button></div></form>}
    <ul>{kontakter.filter(k => k.id !== v?.id).map(k => <li key={k.id} className="flex items-start gap-2 border-t border-kant py-2.5 first:border-0"><div className="min-w-0 flex-1 pt-1.5"><b className="font-semibold">{k.navn}</b>{k.rolle && <span className="text-dim">, {k.rolle}</span>}
      <div className="flex flex-wrap gap-x-4 text-[14px]">{k.telefon && <a className="flex min-h-9 items-center gap-1.5 underline underline-offset-2" href={'tel:' + k.telefon.replace(/[^\d+]/g, '')}><Phone size={14} aria-hidden />{k.telefon}</a>}{k.mail && <a className="flex min-h-9 min-w-0 items-center gap-1.5 break-all underline underline-offset-2" href={'mailto:' + encodeURIComponent(k.mail).replace('%40', '@')}><Mail size={14} className="flex-none" aria-hidden />{k.mail}</a>}</div></div>
      {slet === k.id ? <><button className="kn !min-h-10 !bg-[#b92c3e] !text-white" onClick={() => gem(async () => { await x.lager.sletKontakt(k.id); saet(l => l.filter(y => y.id !== k.id)); setSlet(null) })}>Slet</button><button className="kn !min-h-10" onClick={() => setSlet(null)}>Behold</button></>
        : <><Ikon t={`Ret ${k.navn}`} onClick={() => setV({ ...k })}><Pencil size={16} /></Ikon><Ikon t={`Slet ${k.navn}`} onClick={() => setSlet(k.id)}><Trash2 size={16} /></Ikon></>}</li>)}</ul>
  </section>
}
