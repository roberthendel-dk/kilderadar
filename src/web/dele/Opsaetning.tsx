import { useState } from 'react'
import type { Lager } from '../lager/lager'
import { Eksport, Installation, Sikkerhedskopi } from './Data'

export type Tema = 'system' | 'lys' | 'moerk'
interface Props { lager: Lager; navn: string; setNavn(n: string): void; tema: Tema; setTema(t: Tema): void; fejl(e: unknown): void; besked(s: string): void; logUd(alle: boolean): void; startDemo(): void; slutDemo(): void; kunDemo: boolean; opdater(): void }

export function Opsaetning({ lager, navn, setNavn, tema, setTema, fejl, besked, logUd, startDemo, slutDemo, kunDemo, opdater }: Props) {
  const [n, setN] = useState(navn)
  return (
    <div className="max-w-[640px]">
      <h1 className="mb-6">Indstillinger</h1>
      <section className="kort mb-3.5 p-6"><h2>Navn</h2>
        <form className="mt-3 flex gap-2" onSubmit={async e => { e.preventDefault(); try { setNavn((await lager.gemIndstillinger({ navn: n })).navn); besked('Navnet er gemt') } catch (x) { fejl(x) } }}>
          <input className="ind" value={n} maxLength={60} onChange={e => setN(e.target.value)} aria-label="Dit navn" /><button className="kn kn-p" disabled={!n.trim() || n.trim() === navn}>Gem</button></form></section>
      <section className="kort mb-3.5 p-6"><h2>Udseende</h2>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Udseende">{([['system', 'Følg enheden'], ['lys', 'Lyst'], ['moerk', 'Mørkt']] as const).map(([k, t]) => <button key={k} className="chip" aria-pressed={tema === k} onClick={() => setTema(k)}>{t}</button>)}</div></section>
      <Eksport lager={lager} fejl={fejl} besked={besked} />
      <Sikkerhedskopi lager={lager} fejl={fejl} besked={besked} opdater={opdater} />
      {!kunDemo && <Installation />}
      <section className="kort mb-3.5 p-6"><h2>Demo</h2>
        {lager.demo ? <><p className="mb-3 mt-1 text-dim">{kunDemo ? 'Dine ændringer ligger kun i denne browser. Du kan begynde forfra når som helst.' : 'Alt i demoen ligger kun i denne browser og slettes, når du afslutter.'}</p><button className="kn" onClick={slutDemo}>{kunDemo ? 'Nulstil demoen' : 'Afslut og slet demodata'}</button></>
          : <><p className="mb-3 mt-1 text-dim">Se appen med opdigtede fund. Dine egne fund og noter bliver ikke rørt.</p><button className="kn" onClick={startDemo}>Start demoen</button></>}</section>
      {!lager.demo && <section className="kort mb-3.5 p-6"><h2>Adgang</h2><p className="mb-3 mt-1 text-dim">Mister du en enhed, kan du logge ud alle steder på én gang.</p>
        <div className="flex flex-wrap gap-2"><button className="kn" onClick={() => logUd(false)}>Log ud her</button><button className="kn" onClick={() => logUd(true)}>Log ud overalt</button></div></section>}
      <section className="kort p-6"><h2>Det skal ikke ligge her</h2><p className="mt-1 text-dim">Registrér ikke fortrolige kilder i Kilderadar. Noterne ligger ukrypteret i din egen database hos Cloudflare.</p></section>
    </div>
  )
}
