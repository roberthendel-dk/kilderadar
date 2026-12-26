import { useState } from 'react'
import { Popover } from 'radix-ui'
import { X } from 'lucide-react'
import type { Ord } from '../../faelles/typer'
import { laesOrd, visOrd } from '../../faelles/regler'

/** Søgeord som små etiketter. Enter eller komma tilføjer, klik på et ord giver flere valg */
export function Ordfelt({ id, label, hjaelp, ord, saet, rolle, flertydige, farve = '!bg-lav' }: { id: string; label: string; hjaelp?: string; ord: Ord[]; saet(l: Ord[]): void; rolle: Ord['rolle']; flertydige?: boolean; farve?: string }) {
  const [t, setT] = useState('')
  const laeg = (raa: string) => {
    const nye = raa.split(/[,;\n]/).map(laesOrd).filter(x => !!x).filter((x, i, a) => !ord.some(o => visOrd(o).toLowerCase() === visOrd(x).toLowerCase()) && a.findIndex(y => visOrd(y).toLowerCase() === visOrd(x).toLowerCase()) === i)
    if (nye.length) saet([...ord, ...nye.map(x => ({ ...x, rolle, flertydigt: false, undtagelser: [] }))])
    setT('')
  }
  const ret = (i: number, a: Partial<Ord>) => saet(ord.map((o, j) => (j === i ? { ...o, ...a } : o)))
  return (
    <div>
      <label htmlFor={id} className="block font-semibold">{label}</label>{hjaelp && <p className="mb-2 mt-0.5 text-[13px] text-dim">{hjaelp}</p>}
      <div className="flex flex-wrap gap-1.5 rounded-[14px] border border-kant bg-bg p-2 focus-within:border-lilla">
        {ord.map((o, i) => <span key={visOrd(o) + i} className={`tag !gap-0 !p-0 ${farve}`}>
          <Popover.Root><Popover.Trigger className="min-h-9 rounded-l-lg pl-2.5 pr-1 text-[14px]" title="Flere valg">{visOrd(o)}{o.flertydigt && <span className="ml-1.5 text-[12px] font-normal">flertydigt</span>}{!!o.undtagelser?.length && <span className="ml-1.5 text-[12px] font-normal">med undtagelser</span>}</Popover.Trigger>
            <Popover.Portal><Popover.Content className="menu !w-[300px] !p-4 text-[14px]" sideOffset={6} collisionPadding={12}>
              {!o.ord.includes(' ') && <fieldset className="grid gap-1"><legend className="mb-1 font-semibold">Hvad skal det ramme?</legend>{([['helt_ord', 'Kun hele ordet'], ['starter_med', 'Alle ord, der begynder sådan']] as const).map(([k, n]) => <label key={k} className="flex min-h-9 items-center gap-2.5"><input type="radio" className="size-4 accent-[#7353E8]" checked={o.match === k} onChange={() => ret(i, { match: k, ...(k === 'helt_ord' ? { undtagelser: [] } : {}) })} />{n}</label>)}</fieldset>}
              {o.match === 'starter_med' && <label className="mt-2 block font-semibold">Undtagen ord, der begynder med<input className="ind mt-1 !font-normal" defaultValue={o.undtagelser?.join(', ')} placeholder="Fx protestant" onBlur={e => ret(i, { undtagelser: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></label>}
              {flertydige && <label className="mt-2 flex items-start gap-2.5"><input type="checkbox" className="mt-0.5 size-4 accent-[#7353E8]" checked={!!o.flertydigt} onChange={e => ret(i, { flertydigt: e.target.checked })} /><span>Ordet kan betyde andre ting<span className="block text-[13px] text-dim">Så skal opslaget også nævne et støtteord, et signalord eller et andet sted.</span></span></label>}
              {o.ord.includes(' ') && !flertydige && <p className="text-dim">Ordene skal stå lige efter hinanden.</p>}
            </Popover.Content></Popover.Portal></Popover.Root>
          <button type="button" className="grid min-h-9 w-8 place-items-center" aria-label={`Fjern ${visOrd(o)}`} onClick={() => saet(ord.filter((_, j) => j !== i))}><X size={14} /></button></span>)}
        <input id={id} className="h-9 min-w-[150px] flex-1 bg-transparent px-1.5 text-[16px] outline-none placeholder:text-dim placeholder:opacity-100" value={t} placeholder="Skriv et ord, tryk Enter" enterKeyHint="done" autoCapitalize="off"
          onChange={e => (/[,;\n]/.test(e.target.value) ? laeg(e.target.value) : setT(e.target.value))} onBlur={() => t.trim() && laeg(t)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (t.trim()) laeg(t) } else if (e.key === 'Backspace' && !t && ord.length) saet(ord.slice(0, -1)) }} />
      </div>
    </div>
  )
}
