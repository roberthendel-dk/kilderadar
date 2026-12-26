import { useEffect, useState } from 'react'
import type { Relevans, Vaegte } from '../../faelles/typer'
import { SCOREHJAELP } from './Kort'
import { Ordfelt } from './Ordfelt'
import { vurderAlle, type Sidehjaelp } from './Profil'

const NAVNE: [keyof Vaegte, string, string][] = [['sted', 'Sted', 'Opslaget nævner et sted fra dine profiler'], ['signal', 'Signalord', 'Et ord fra listen herunder'], ['person', 'Personer og institutioner', 'En fra din personliste eller en institution'], ['aktivitet', 'Aktivitet', 'Svar, delinger og synes godt om'], ['ord', 'Emner', 'Søgeord ud over stedet'], ['alder', 'Alder', 'Nye opslag får flest point']]
export function Relevansskaerm(x: Sidehjaelp) {
  const [v, setV] = useState<Relevans | null>(null), [i, setI] = useState(false)
  useEffect(() => { x.lager.relevans().then(setV, x.fejl) }, [])
  if (!v) return <p role="status" className="text-dim">Henter …</p>
  const sum = Object.values(v.vaegte).reduce((a, b) => a + b, 0)
  const gem = async (r: Relevans | { nulstil: true }, t: string) => { setI(true); try { setV(await x.lager.gemRelevans(r)); await vurderAlle(x.lager); x.opdater(); x.besked(t) } catch (e) { x.fejl(e) } finally { setI(false) } }
  return (
    <div className="max-w-[760px]">
      <h1>Relevans</h1><p className="mt-1.5 max-w-[64ch] text-dim">Bestem, hvad der trækker et fund op. {SCOREHJAELP}</p>
      <section className="kort mt-6 p-6 max-md:p-[18px]"><h2>Vægtning</h2><p className="mb-3 mt-1 text-[14px] text-dim">Tallene regnes om, så et fund altid kan få op til 100.</p>
        {NAVNE.map(([k, n, h]) => <div key={k} className="grid grid-cols-[minmax(0,1fr)_64px] items-center gap-x-4 border-t border-kant py-3 sm:grid-cols-[minmax(0,1fr)_200px_64px]"><label htmlFor={'v-' + k}><span className="font-semibold">{n}</span><span className="block text-[13px] text-dim">{h}</span></label>
          <input id={'v-' + k} type="range" min={0} max={50} className="w-full accent-[#7353E8] max-sm:col-span-2 max-sm:row-start-2" value={v.vaegte[k]} onChange={e => setV({ ...v, vaegte: { ...v.vaegte, [k]: +e.target.value } })} /><span className="text-right font-semibold tabular-nums max-sm:col-start-2 max-sm:row-start-1">{sum ? Math.round((100 * v.vaegte[k]) / sum) : 0} %</span></div>)}</section>
      <section className="kort mt-3.5 grid gap-6 p-6 max-md:p-[18px]"><Ordfelt id="r1" label="Signalord" hjaelp="Ord, der ofte dukker op i historier." ord={v.signal} saet={signal => setV({ ...v, signal })} rolle="mindst_et" /><Ordfelt id="r2" label="Institutioner" ord={v.institution} saet={institution => setV({ ...v, institution })} rolle="mindst_et" farve="!bg-himmel" /></section>
      <div className="mt-4 flex flex-wrap gap-2"><button className="kn kn-p" disabled={i || !sum} onClick={() => gem(v, 'Relevansen er gemt, og dine fund er vurderet på ny')}>{i ? 'Vurderer dine fund …' : 'Gem'}</button><button className="kn" disabled={i} onClick={() => gem({ nulstil: true }, 'Relevansen er sat tilbage til start')}>Brug startindstillingerne</button></div>
    </div>
  )
}
