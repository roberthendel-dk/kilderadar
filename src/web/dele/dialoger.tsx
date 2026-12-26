import { useContext, useState, type ReactNode } from 'react'
import { Dialog } from 'radix-ui'
import { X } from 'lucide-react'
import { Brugerfejl, type NytFund } from '../../faelles/typer'
import { laesLink } from '../../faelles/link'
import type { Lager } from '../lager/lager'
import { Ikon, Maerke } from './basis'
import { Platforme } from './platforme'

/** Fokus på selve vinduet. Lå det på luk-knappen, ville Esc først lukke knappens værktøjstip. */
export const fokusVindue = (e: Event) => { e.preventDefault(); (e.target as HTMLElement).focus() }

export function Vindue({ titel, luk, bred, children }: { titel: string; luk(): void; bred?: boolean; children: ReactNode }) {
  return (
    <Dialog.Root open onOpenChange={o => !o && luk()}><Dialog.Portal><Dialog.Overlay className="slor !z-50" />
      <Dialog.Content className={`dialog ${bred ? '!w-[min(720px,calc(100%-24px))]' : ''}`} aria-describedby={undefined} onOpenAutoFocus={fokusVindue}>
        <div className="-mr-2 -mt-2 mb-3 flex items-center justify-between"><Dialog.Title className="text-[22px] font-bold tracking-[-0.022em]">{titel}</Dialog.Title><Dialog.Close asChild><Ikon t="Luk"><X size={19} /></Ikon></Dialog.Close></div>
        {children}
      </Dialog.Content></Dialog.Portal></Dialog.Root>
  )
}

export function NytOpslag({ lager, forum, luk, gemt }: { lager: Lager; forum?: string; luk(): void; gemt(id: number, fandtes: boolean): void }) {
  const platforme = useContext(Platforme)
  const [n, setN] = useState<NytFund>({ url: '', forum }), [fejl, setFejl] = useState(''), [i, setI] = useState(false)
  const s = (k: keyof NytFund) => ({ value: n[k] ?? '', onChange: (e: { target: { value: string } }) => { setN({ ...n, [k]: e.target.value }); setFejl('') } })
  let p: string | null = null
  try { if (/\.[a-z]{2}/i.test(n.url)) p = laesLink(n.url, platforme.filter(p => p.egen)).platform } catch {}
  return (
    <Vindue titel="Gem et opslag" luk={luk}>
      <form className="grid gap-4" onSubmit={async e => {
        e.preventDefault(); if (i) return; setI(true)
        try { gemt(await lager.tilfoej(n), false) } catch (x) {
          if (x instanceof Brugerfejl && x.kode === 'findes') gemt((x.data as { id: number }).id, true)
          else setFejl(x instanceof Brugerfejl ? x.message : 'Opslaget kunne ikke gemmes. Prøv igen.')
        } finally { setI(false) }
      }}>
        <div><label htmlFor="n-url" className="mb-1 block font-semibold">Link til opslaget</label>
          <input id="n-url" className="ind" autoFocus inputMode="url" autoCapitalize="off" spellCheck={false} placeholder="https://" aria-invalid={!!fejl} aria-describedby="n-info" {...s('url')} />
          <p id="n-info" className={`mt-1.5 flex min-h-7 items-center gap-2 text-[13px] ${fejl ? 'text-fejl' : 'text-dim'}`} role={fejl ? 'alert' : undefined}>{fejl || (p ? <><Maerke p={p} />{platforme.find(x => x.id === p)?.navn}</> : 'Kilderadar henter ikke opslaget. Skriv selv det, du vil huske.')}</p></div>
        <div><label htmlFor="n-o" className="mb-1 block font-semibold">Overskrift</label><input id="n-o" className="ind" maxLength={300} {...s('overskrift')} /></div>
        <div><label htmlFor="n-t" className="mb-1 block font-semibold">Tekst fra opslaget</label><textarea id="n-t" className="ind" maxLength={20000} {...s('tekst')} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="n-a" className="mb-1 block font-semibold">Afsender</label><input id="n-a" className="ind" maxLength={200} {...s('afsender')} /></div>
          <div><label htmlFor="n-f" className="mb-1 block font-semibold">Gruppe eller forum</label><input id="n-f" className="ind" maxLength={200} {...s('forum')} /></div>
        </div>
        <div><label htmlFor="n-d" className="mb-1 block font-semibold">Hvornår blev det slået op?</label><input id="n-d" type="datetime-local" className="ind" {...s('offentliggjort')} /></div>
        <button className="kn kn-p" disabled={i || !n.url.trim()}>{i ? 'Gemmer …' : 'Gem opslag'}</button>
      </form>
    </Vindue>
  )
}

export function Genveje({ luk }: { luk(): void }) {
  return <Vindue titel="Tastaturgenveje" luk={luk}><dl>{[['J og K', 'Næste og forrige fund'], ['Enter', 'Åbn fundet'], ['O', 'Åbn originalopslaget'], ['G', 'Gem'], ['F', 'Til opfølgning'], ['X', 'Irrelevant'], ['N', 'Gem et opslag'], ['/', 'Søg'], ['Esc', 'Luk'], ['?', 'Vis genvejene']].map(([t, n]) => (
    <div key={t} className="flex justify-between border-t border-kant py-2.5 first:border-0"><dt>{n}</dt><dd className="font-semibold">{t}</dd></div>))}</dl></Vindue>
}
