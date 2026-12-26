import { useEffect, useState } from 'react'
import { STATISTIKDAGE } from '../../faelles/sager'
import type { Statistik, Statistikrad } from '../../faelles/typer'
import type { Sidehjaelp } from './Profil'

const F = new Intl.DateTimeFormat('da-DK', { timeZone: 'UTC', day: 'numeric', month: 'short' }), L = new Intl.DateTimeFormat('da-DK', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
const d = (s: string, f = F) => f.format(new Date(s + 'T12:00:00Z'))

/** Søjler pr. dag. Den del, du har brugt, er fremhævet. Tallene står også i tabellen under */
function Dage({ pr }: { pr: Statistik['pr'] }) {
  const [v, setV] = useState<number | null>(null), maks = Math.max(...pr.map(x => x.fund)), top = maks <= 4 ? 4 : Math.ceil(maks / 4) * 4, n = pr.length, x = v === null ? null : pr[v]
  return <figure className="mt-4">
    <figcaption className="mb-3 flex min-h-6 flex-wrap items-center gap-x-5 text-[13px] text-dim">{x ? <span className="text-ink"><b className="font-semibold">{d(x.dag, L).replace(/^./, c => c.toUpperCase())}:</b> {x.fund} fund, {x.brugt} brugt</span> : <><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-lilla" />Brugt af dig</span><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-[var(--soejle)]" />Øvrige fund</span></>}</figcaption>
    <div className="flex gap-2"><div className="relative w-6 text-right text-[12px] tabular-nums text-dim" aria-hidden>{[0, .5, 1].map(y => <span key={y} className="absolute right-0 translate-y-1/2" style={{ bottom: `${y * 100}%` }}>{top * y}</span>)}</div>
      <div className="relative h-[180px] flex-1" onMouseLeave={() => setV(null)}>{[0, .5, 1].map(y => <i key={y} className="absolute inset-x-0 h-px bg-kant" style={{ bottom: `${y * 100}%` }} />)}
        <div className="absolute inset-0 flex">{pr.map((y, i) => <button key={y.dag} className="flex h-full flex-1 flex-col items-center justify-end gap-[2px] rounded-t-md hover:bg-felt focus-visible:bg-felt" aria-label={`${d(y.dag, L)}: ${y.fund} fund, ${y.brugt} brugt`} onMouseEnter={() => setV(i)} onFocus={() => setV(i)} onBlur={() => setV(null)} onClick={() => setV(i)}>
          {y.fund > y.brugt && <i className="block w-[68%] max-w-6 rounded-t bg-[var(--soejle)]" style={{ height: `${((y.fund - y.brugt) / top) * 100}%` }} />}{y.brugt > 0 && <i className={`block w-[68%] max-w-6 bg-lilla ${y.fund === y.brugt ? 'rounded-t' : ''}`} style={{ height: `${(y.brugt / top) * 100}%` }} />}</button>)}</div></div></div>
    <div className="ml-8 mt-1.5 flex justify-between text-[12px] text-dim" aria-hidden>{[0, Math.floor((n - 1) / 2), n - 1].map(i => <span key={i}>{d(pr[i].dag)}</span>)}</div>
  </figure>
}

function Tabel({ titel, tom, l, navn }: { titel: string; tom: string; l: Statistikrad[]; navn: string }) {
  return <section className="kort mt-3.5 p-6 max-md:p-[18px]"><h2 className="mb-2">{titel}</h2>{!l.length ? <p className="text-dim">{tom}</p> : <table className="w-full text-[14px]"><thead><tr className="text-dim">{[navn, 'Fund', 'Brugt', 'Irrelevant'].map((t, i) => <th key={t} scope="col" className={`py-2 font-medium ${i === 3 ? 'w-[86px] text-right' : i ? 'w-[76px] text-right max-md:w-[54px]' : 'text-left'}`}>{t}</th>)}</tr></thead>
    <tbody>{l.map(x => <tr key={x.navn} className="border-t border-kant"><th scope="row" className="break-words py-2.5 pr-3 text-left font-medium">{x.navn}</th>{[x.fund, x.brugt, x.irrelevant].map((n, i) => <td key={i} className={`text-right tabular-nums ${i === 1 && n ? 'font-semibold' : ''} ${n ? '' : 'text-dim'}`}>{n}</td>)}</tr>)}</tbody></table>}</section>
}

export function Statistikskaerm(x: Sidehjaelp) {
  const [s, setS] = useState<Statistik | null>(null), [dage, setDage] = useState(14)
  useEffect(() => { let med = true; x.lager.statistik(dage).then(y => med && setS(y), x.fejl); return () => { med = false } }, [dage])
  if (!s) return <p role="status" className="text-dim">Henter …</p>
  const behandlet = s.ialt - s.ulaest
  return <div className="max-w-[900px]">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><h1>Statistik</h1><p className="mt-1.5 max-w-[60ch] text-dim">Se, om den automatiske søgning giver noget, du kan bruge.</p></div>
      <div className="flex gap-1.5" role="group" aria-label="Periode">{STATISTIKDAGE.map(n => <button key={n} className="chip" aria-pressed={dage === n} onClick={() => setDage(n)}>{n} dage</button>)}</div></div>
    <section className="kort mt-6 p-6 max-md:p-[18px]"><h2>Fund fra den automatiske søgning</h2>
      {s.ialt ? <><p className="mt-2 max-w-[62ch] text-[17px]">Du har brugt <b className="font-semibold">{s.brugt} af {s.ialt}</b> fund. {s.irrelevant > 0 && `${s.irrelevant} var irrelevante. `}{s.ulaest > 0 && `${s.ulaest} er ikke læst endnu.`}</p><Dage pr={s.pr} /></> : <p className="mt-2 text-dim">Der er ingen automatiske fund i perioden. Tryk Scan nu på overblikket, eller se under Integrationer, om Bluesky er sat op.</p>}
      <p className="mt-5 max-w-[66ch] text-[13px] text-dim">Et fund tæller som brugt, når det har bogmærke, ligger i en sag eller har en status som Interessant, Til opfølgning eller Publiceret.{(s.egne > 0 || s.historier > 0) && ` I perioden har du også selv gemt ${s.egne} opslag og oprettet ${s.historier === 1 ? '1 sag' : `${s.historier} sager`}.`}</p>
    </section>
    <Tabel titel="Søgeprofiler" navn="Profil" l={s.profiler} tom="Der er ingen fund i perioden." />
    <Tabel titel="Søgeord" navn="Ord" l={s.ord} tom="Der er ingen fund i perioden." />
    {behandlet > 0 && <p className="mt-3 text-[13px] text-dim">Et fund kan ramme flere profiler og ord, så tallene kan ikke lægges sammen. Giver et ord mest irrelevante fund, kan du rette det i søgeprofilen.</p>}
  </div>
}
