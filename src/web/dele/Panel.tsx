import { useEffect, useRef, useState } from 'react'
import { Dialog } from 'radix-ui'
import { ExternalLink, Link, MessagesSquare, Pencil, Trash2, X } from 'lucide-react'
import { STATUSNAVN, STATUSSER, type Aendring, type Detalje, type Note, type Profil, type Status } from '../../faelles/typer'
import { titel } from '../../faelles/tekst'
import { visTid } from '../../faelles/tid'
import type { Lager } from '../lager/lager'
import { Ikon, Maerke, Radar } from './basis'
import { fokusVindue } from './dialoger'
import { Afsender, Etiketter, Fremhaevet, SCOREHJAELP, Ud } from './Kort'

interface Props {
  id: number; startNote: boolean; lager: Lager; profiler: Profil[]
  luk(): void; aendret(): void; fejl(e: unknown): void; kopier(url: string): void; demolink: (() => void) | null
}
const kladdeNoegle = (l: Lager, id: number) => `kr-kladde-${l.demo ? 'd' : 's'}-${id}`

export function Panel({ id, startNote, lager, profiler, luk, aendret, fejl, kopier, demolink }: Props) {
  const [d, setD] = useState<Detalje | null>(null)
  const [note, setNote] = useState(() => { try { return sessionStorage.getItem(kladdeNoegle(lager, id)) ?? '' } catch { return '' } })
  const [ret, setRet] = useState<{ id: number; t: string } | null>(null), [slet, setSlet] = useState<number | null>(null)
  const [tag, setTag] = useState(''), [i, setI] = useState(false)
  const felt = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { lager.et(id).then(setD, e => { fejl(e); luk() }) }, [id])
  useEffect(() => { if (d && startNote) felt.current?.focus() }, [!d])
  // Kladden overlever, hvis panelet eller fanen lukkes ved et uheld
  useEffect(() => { try { note ? sessionStorage.setItem(kladdeNoegle(lager, id), note) : sessionStorage.removeItem(kladdeNoegle(lager, id)) } catch {} }, [note])

  const f = d?.fund
  const aendr = async (a: Aendring) => {
    const foer = d!
    setD({ ...foer, fund: { ...foer.fund, ...a } })
    try { await lager.aendr([id], a); aendret() } catch (e) { setD(foer); fejl(e) }
  }
  const noter = (fn: (n: Note[]) => Note[]) => setD(x => x && { ...x, noter: fn(x.noter) })
  const gem = async (fn: () => Promise<void>) => { if (i) return; setI(true); try { await fn(); aendret() } catch (e) { fejl(e) } finally { setI(false) } }
  const tags = (t: string[]) => gem(async () => { const n = await lager.tags(id, t); setD(x => x && { ...x, fund: { ...x.fund, tags: n } }); setTag('') })
  const gemNote = () => note.trim() && gem(async () => { const n = await lager.nyNote(id, note); noter(l => [n, ...l]); setNote('') })
  const cmd = (fn: () => void) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); fn() } }

  return (
    <Dialog.Root open onOpenChange={o => !o && luk()}>
      <Dialog.Portal>
        <Dialog.Overlay className="slor" />
        <Dialog.Content className="panel" aria-describedby={undefined} onOpenAutoFocus={fokusVindue} onCloseAutoFocus={e => { e.preventDefault(); document.querySelector<HTMLElement>(`#fund-${id} h3 a, #fund-${id} h3 button`)?.focus({ preventScroll: true }) }}>
          <div className="sticky top-0 z-10 flex items-center justify-between bg-kort px-4 pb-1 pt-[max(10px,env(safe-area-inset-top))]">
            <Dialog.Close asChild><Ikon t="Luk"><X size={19} /></Ikon></Dialog.Close>
            {f && !f.slettet && <Ikon t="Kopiér link" onClick={() => kopier(f.url)}><Link size={18} /></Ikon>}
          </div>
          {!f || !d ? <><Dialog.Title className="sr-only">Henter fund</Dialog.Title><p className="px-6 py-10 text-dim">Henter …</p></> : (
            <div className="px-6 pb-12 pt-2 max-md:px-4">
              <div className="flex items-center gap-2.5 text-[13px] text-dim">
                <Maerke p={f.platform} stor />
                <div className="leading-[1.4]">
                  {f.afsenderUrl && !f.slettet ? <Ud href={f.afsenderUrl} demo={demolink} className="inline text-[14px] font-semibold text-ink underline-offset-2 hover:underline">{f.afsenderNavn}</Ud> : <strong className="text-[14px] font-semibold text-ink"><Afsender f={f} /></strong>} {f.afsenderHandle}{f.forum && f.afsenderNavn && <> i {f.forum}</>}
                  <br />{f.offentliggjort ? `Opslået ${visTid(f.offentliggjort)}, ` : ''}{f.manuel ? 'gemt' : 'fundet'} {visTid(f.registreret)}
                </div>
              </div>
              <Dialog.Title className="mb-2.5 mt-3.5 text-[23px] font-bold leading-[1.22] tracking-[-0.024em]">{titel(f)}</Dialog.Title>
              {f.slettet && <p className="text-dim">Teksten er fjernet her, fordi afsenderen har slettet opslaget. Dine egne noter er bevaret.</p>}
              {f.tekst && f.tekst !== titel(f) && <p className="whitespace-pre-line break-words"><Fremhaevet f={f} t={!f.overskrift && f.tekst.startsWith(titel(f)) ? f.tekst.slice(titel(f).length).trim() : f.tekst} /></p>}
              {f.billede && <img src={f.billede} alt="" loading="lazy" referrerPolicy="no-referrer" className="mt-4 max-h-[320px] w-full rounded-2xl object-cover" onError={e => { e.currentTarget.style.display = 'none' }} />}
              {f.linkTitel && <p className="mt-3 text-[14px]">Linker til: {f.linkUrl ? <a className="font-semibold underline underline-offset-2" href={f.linkUrl} target="_blank" rel="noopener noreferrer">{f.linkTitel}</a> : f.linkTitel}</p>}
              {!f.slettet && <div className="mt-4 flex flex-wrap gap-2">
                <Ud href={f.url} demo={demolink} className="kn kn-p"><ExternalLink size={18} />Åbn originalen</Ud>
                {f.traadUrl && <Ud href={f.traadUrl} demo={demolink} className="kn"><MessagesSquare size={18} />{f.svar === 1 ? 'Se 1 svar' : `Se ${f.svar ?? ''} svar`}</Ud>}
              </div>}

              {f.score !== null && <section className="mt-6 rounded-2xl bg-felt p-[18px]">
                <div className="flex items-center gap-3 pb-3 text-[13px]"><Radar f={f} s={62} /><span><b className="block text-[30px] font-bold leading-none tracking-[-0.03em]">{f.score}</b>af 100 i relevans</span></div>
                {f.forklaring?.map(g => <div key={g.tekst} className="flex justify-between gap-4 border-t border-kant py-[7px] text-[14px]"><span>{g.tekst}</span><b className="font-semibold tabular-nums">+{g.point}</b></div>)}
                <p className="mt-2.5 text-[13px] text-dim">{SCOREHJAELP}</p>
              </section>}

              <section className="mt-7"><h2 className="mb-3">Dit arbejde</h2>
                <div className="grid grid-cols-2 gap-3 text-[13px] text-dim">
                  <label>Status<select className="ind mt-1" value={f.status} onChange={e => aendr({ status: e.target.value as Status })}>{STATUSSER.map(s => <option key={s} value={s}>{STATUSNAVN[s]}</option>)}</select></label>
                  <label>Følg op<input type="date" className="ind mt-1" value={f.opfoelgning ?? ''} onChange={e => { const v = e.target.value || null; if (v && !/^20\d\d-/.test(v)) return; aendr({ opfoelgning: v, ...(v && ['ulaest', 'laest', 'interessant'].includes(f.status) ? { status: 'opfoelgning' } : {}) }) }} /></label>
                </div>
              </section>

              <section className="mt-7"><h2 className="mb-3">Noter</h2>
                <textarea ref={felt} className="ind" value={note} onChange={e => setNote(e.target.value)} onKeyDown={cmd(gemNote)} placeholder="Hvem skal du ringe til? Hvad mangler du at få bekræftet?" aria-label="Ny note" />
                {note.trim() && <button className="kn kn-p mt-2" disabled={i} onClick={gemNote}>Gem note</button>}
                <ul className="mt-2">{d.noter.map(n => (
                  <li key={n.id} className="border-t border-kant py-3 first:border-0">
                    {ret?.id === n.id ? <>
                      <textarea autoFocus className="ind" value={ret.t} aria-label="Ret note" onChange={e => setRet({ id: n.id, t: e.target.value })} />
                      <div className="mt-2 flex gap-2"><button className="kn kn-p" disabled={i || !ret.t.trim()} onClick={() => gem(async () => { const r = await lager.retNote(n.id, ret.t); noter(l => l.map(x => (x.id === n.id ? r : x))); setRet(null) })}>Gem note</button><button className="kn" onClick={() => setRet(null)}>Fortryd</button></div>
                    </> : <>
                      <p className="whitespace-pre-line break-words">{n.tekst}</p>
                      <div className="flex items-center text-[13px] text-dim"><span className="flex-1">{visTid(n.oprettet)}{n.aendret !== n.oprettet && ', rettet'}</span>
                        {slet === n.id ? <><button className="kn !min-h-10 !bg-fejl !text-white" onClick={() => gem(async () => { await lager.sletNote(n.id); noter(l => l.filter(x => x.id !== n.id)); setSlet(null) })}>Slet noten</button><button className="kn ml-2 !min-h-10" onClick={() => setSlet(null)}>Behold</button></>
                          : <><Ikon t="Ret note" onClick={() => setRet({ id: n.id, t: n.tekst })}><Pencil size={16} /></Ikon><Ikon t="Slet note" onClick={() => setSlet(n.id)}><Trash2 size={16} /></Ikon></>}
                      </div></>}
                  </li>))}</ul>
              </section>

              <section className="mt-5"><h2 className="mb-3">Emneord</h2>
                <form className="flex flex-wrap items-center gap-1.5" onSubmit={e => { e.preventDefault(); if (tag.trim()) tags([...f.tags, tag]) }}>
                  {f.tags.map(t => <span key={t} className="tag !min-h-9 !bg-felt !py-0 !pr-0">{t}<button type="button" className="grid size-9 place-items-center" aria-label={`Fjern ${t}`} onClick={() => tags(f.tags.filter(x => x !== t))}><X size={14} /></button></span>)}
                  <input className="ind !w-auto min-w-[180px] flex-1" value={tag} maxLength={40} enterKeyHint="done" onChange={e => setTag(e.target.value)} placeholder="Skriv et emneord, tryk Enter" aria-label="Nyt emneord" />
                </form>
              </section>
              {(f.match.length > 0 || f.personer.length > 0) && <section className="mt-7"><h2 className="mb-3">Hvorfor det blev fundet</h2><div className="flex flex-wrap gap-1.5"><Etiketter f={{ ...f, tags: [] }} profiler={profiler} /></div></section>}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
