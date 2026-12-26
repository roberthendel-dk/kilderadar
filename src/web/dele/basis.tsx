import { Tooltip } from 'radix-ui'
import { Globe } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { Fund } from '../../faelles/typer'
import { MAERKER } from './maerker'
import { usePlatform } from './platforme'

export function Maerke({ p, stor }: { p: string; stor?: boolean }) {
  const m = MAERKER[p], { navn, farve } = usePlatform(p), s = stor ? 34 : 28
  return (
    <span className="grid flex-none place-items-center rounded-[9px] text-white" style={{ width: s, height: s, background: farve }} title={navn}>
      {m ? <svg viewBox={m.boks} width="15" height="15" fill="currentColor" aria-hidden><path d={m.d} /></svg> : p === 'web' ? <Globe size={15} aria-hidden /> : <b className="text-[14px] font-bold leading-none" aria-hidden>{navn[0]?.toUpperCase()}</b>}
    </span>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-[20px] font-bold tracking-[-0.025em] text-white">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden><g fill="none" strokeLinecap="round" strokeWidth="3.4"><path d="M4 4.5A23.5 23.5 0 0 1 27.5 28" stroke="#C6F773" /><path d="M4 13.5A14.5 14.5 0 0 1 18.5 28" stroke="#fff" /></g><circle cx="7" cy="25" r="4" fill="#C6F773" /></svg>
      <span>Kilde<span className="text-lime">radar</span></span>
    </span>
  )
}

const MAKS = { sted: 30, signal: 25, aktivitet: 15 } as const
/** Tre buer: sted, signalord og aktivitet. Tallet står altid ved siden af. */
export function Radar({ f, s }: { f: Fund; s: number }) {
  const del = (k: keyof typeof MAKS) => Math.min(1, (f.forklaring ?? []).filter(g => g.slags === k).reduce((n, g) => n + g.point, 0) / MAKS[k])
  return (
    <svg viewBox="0 0 40 40" width={s} height={s} aria-hidden className="flex-none">
      {([[34, 'sted', '#7353E8'], [24, 'signal', '#7DBA1E'], [14, 'aktivitet', '#FFB84C']] as const).map(([r, k, c]) => {
        const d = `M3 ${37 - r}A${r} ${r} 0 0 1 ${3 + r} 37`, v = del(k)
        return <g key={k} fill="none" strokeWidth="5.5"><path d={d} stroke="var(--spor)" />{v > 0 && <path d={d} stroke={c} strokeDasharray={`${(r * Math.PI * v) / 2} 99`} />}</g>
      })}
      <circle cx="4.5" cy="35.5" r="3.5" fill="currentColor" />
    </svg>
  )
}

export const Tip = ({ t, children }: { t: string; children: ReactNode }) => (
  <Tooltip.Root><Tooltip.Trigger asChild>{children}</Tooltip.Trigger><Tooltip.Portal><Tooltip.Content className="tip" sideOffset={4}>{t}</Tooltip.Content></Tooltip.Portal></Tooltip.Root>
)
export const Ikon = ({ t, children, ...r }: { t: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <Tip t={t}><button type="button" className="ik" aria-label={t} {...r}>{children}</button></Tip>
)
