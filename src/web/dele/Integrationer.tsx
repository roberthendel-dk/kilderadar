import { useEffect, useState } from 'react'
import { ExternalLink, Pause, Play, RefreshCw } from 'lucide-react'
import type { Integration } from '../../faelles/typer'
import { visTid } from '../../faelles/tid'
import { Maerke } from './basis'
import { hver, type Sidehjaelp } from './Profil'

const tal = new Intl.NumberFormat('da-DK')
export function status(i: { satOp: boolean; paaPause: boolean; fejl: string | null; venterTil?: string | null }): { t: string; farve: string } {
  if (!i.satOp) return { t: 'Ikke sat op', farve: '#8A8BA0' }
  if (i.paaPause) return { t: 'På pause', farve: 'var(--adv)' }
  if (i.venterTil && !i.fejl) return { t: 'Venter', farve: 'var(--adv)' }
  return i.fejl ? { t: 'Fejl', farve: '#E5566B' } : { t: 'Aktiv', farve: 'var(--ok)' }
}
export function Integrationsskaerm({ scan, scanner, ...x }: Sidehjaelp & { scan(): void; scanner: { faerdig: number; ialt: number } | null }) {
  const [i, setI] = useState<Integration | null>(null), [test, setTest] = useState<string | null>(null), [t, setT] = useState(false), [r, setR] = useState<Integration['oprydning'] | null>(null)
  const hent = () => x.lager.integration().then(y => { setI(y); setR(o => o ?? y.oprydning) }, x.fejl)
  useEffect(() => { if (!scanner) hent() }, [!scanner])
  if (!i) return <p role="status" className="text-dim">Henter …</p>
  const s = status(i), gem = async (a: Parameters<typeof x.lager.gemIntegration>[0], b: string) => { try { await x.lager.gemIntegration(a); await hent(); x.opdater(); x.besked(b) } catch (e) { x.fejl(e) } }
  return (
    <div className="max-w-[920px]">
      <h1>Integrationer</h1><p className="mt-1.5 text-dim">Kilder, som Kilderadar selv kan søge i.</p>
      <section className="kort mt-6 p-6 max-md:p-[18px]">
        <div className="flex items-center gap-3.5"><Maerke p="bluesky" stor /><div className="flex-1"><h2>Bluesky</h2><p className="text-[13px] text-dim">{i.konto ? `Søger i offentlige opslag som @${i.konto}` : 'Søger i offentlige opslag'}</p></div><span className="flex items-center gap-2 text-[14px] font-semibold"><span className="prik" style={{ background: s.farve }} />{s.t}</span></div>
        {!i.satOp ? <div className="mt-5 border-t border-kant pt-5"><h3>Sådan sætter du Bluesky op</h3><ol className="mt-2 grid list-decimal gap-2 pl-5">
          <li>Opret en gratis konto på <a className="font-semibold underline underline-offset-2" href="https://bsky.app" target="_blank" rel="noopener noreferrer">bsky.app</a>, som du kun bruger til Kilderadar.</li>
          <li>Gå til Settings, Privacy and security og App passwords i Bluesky, og lav en app-adgangskode. Giv den ikke adgang til direkte beskeder.</li>
          <li>Åbn Kilderadar i Cloudflare under Workers & Pages. Gå til Settings og Variables and Secrets, og tilføj to Secrets:<ul className="mt-1 list-disc pl-5"><li><b className="font-semibold">BLUESKY_BRUGER</b>: kontoens brugernavn, fx navn.bsky.social</li><li><b className="font-semibold">BLUESKY_APP_ADGANGSKODE</b>: koden i formatet xxxx-xxxx-xxxx-xxxx</li></ul></li>
          <li>Tryk Deploy, og genindlæs denne side.</li></ol><p className="mt-3 text-[13px] text-dim">Brug aldrig din almindelige adgangskode. Appen afviser den.</p></div>
        : <>
          {(i.fejl || i.venterTil) && <p role="status" className="mt-4 rounded-xl bg-fersk px-4 py-3 text-[14px]">{i.fejl}{i.venterTil && ` Der prøves igen ${visTid(i.venterTil)}.`}</p>}
          <dl className="my-5 grid gap-4 sm:grid-cols-2">{[['Seneste scanning', i.seneste ? visTid(i.seneste) : 'Ikke endnu'], ['Søgninger', `${i.opgaver} forskellige`]].map(([a, b]) => <div key={a}><dt className="text-[13px] text-dim">{a}</dt><dd className="mt-0.5 font-semibold">{b}</dd></div>)}</dl>
          <label className="mb-5 block max-w-xs text-[13px] text-dim">Automatisk søgning<select className="ind mt-1" value={i.plan} onChange={e => gem({ plan: e.target.value as Integration['plan'] }, 'Tidspunktet er gemt')}><option value="aldrig">Kun når jeg trykker Scan nu</option><option value="dag">Hver dag kl. 6</option><option value="time">{i.rundetid > 60 ? `Cirka ${hver(i.rundetid)}` : 'Hver time'}</option></select></label>
          <div className="flex flex-wrap gap-2"><button className="kn kn-p" disabled={!!scanner || i.paaPause} onClick={scan}><RefreshCw size={17} className={scanner ? 'animate-spin' : ''} />{scanner ? `${scanner.faerdig} af ${scanner.ialt}` : 'Scan nu'}</button>
            <button className="kn" disabled={t} onClick={async () => { setT(true); setTest(null); try { const y = await x.lager.testBluesky(); setTest(`Forbindelsen virker. Logget ind som @${y.konto}, og en prøvesøgning gav ${y.antal} opslag.`) } catch (e) { setTest((e as Error).message) } finally { setT(false); hent() } }}>{t ? 'Tester …' : 'Test forbindelsen'}</button>
            {(i.plan !== 'aldrig' || i.paaPause) && <button className="kn" onClick={() => gem({ paaPause: !i.paaPause }, i.paaPause ? 'Scanningen kører igen' : 'Scanningen er sat på pause')}>{i.paaPause ? <><Play size={17} />Start igen</> : <><Pause size={17} />Sæt på pause</>}</button>}</div>
          {test && <p role="status" className="mt-3 text-[14px]">{test}</p>}</>}
      </section>
      <section className="kort mt-3.5 p-6 max-md:p-[18px]"><h2>Dagens forbrug</h2><p className="mb-3 mt-1 text-[14px] text-dim">Appens egen optælling. Dine andre værktøjer på Cloudflare deler grænserne, og de er ikke med her. Ved 95 % holder scanningen pause, til tallene nulstilles kl. 1 om natten (kl. 2 om sommeren).</p>
        {i.forbrug.map(f => <div key={f.navn} className="border-t border-kant py-3"><div className="flex justify-between gap-4 text-[14px]"><span>{f.navn}</span><span className="tabular-nums">{tal.format(f.antal)}{f.graense && ` af ${tal.format(f.graense)}`}</span></div>{f.graense && <div className="mt-1.5 h-2 overflow-hidden rounded bg-felt" role="img" aria-label={`${Math.round((100 * f.antal) / f.graense)} procent brugt`}><i className="block h-full" style={{ width: `${Math.min(100, Math.max(f.antal ? 1 : 0, (100 * f.antal) / f.graense))}%`, background: f.antal / f.graense >= .8 ? 'var(--adv)' : 'var(--lilla)' }} /></div>}</div>)}</section>
      <section className="kort mt-3.5 p-6 max-md:p-[18px]"><h2>Log</h2><p className="mb-2 mt-1 text-[14px] text-dim">Viser kun scanninger, der gav nye fund eller gik galt.</p>{!i.log.length ? <p className="text-dim">Intet endnu.</p> : <ul>{i.log.map(l => <li key={l.id} className="flex gap-4 border-t border-kant py-2.5 text-[14px]"><span className="w-[104px] flex-none text-dim">{visTid(l.tid)}</span><span>{l.nye > 0 && `${l.nye} ${l.nye === 1 ? 'nyt fund' : 'nye fund'}. `}{l.fejl}</span></li>)}</ul>}</section>
      {!!i.ignorerede.length && <section className="kort mt-3.5 p-6 max-md:p-[18px]"><h2>Afsendere, du ikke vil se</h2><ul className="mt-2">{i.ignorerede.map(a => <li key={a.id} className="flex items-center justify-between gap-3 border-t border-kant py-2 first:border-0"><span className="min-w-0 truncate">{a.navn}</span><button className="kn !min-h-10" onClick={async () => { try { await x.lager.fjernIgnorer(a.id); await hent(); x.besked('Afsenderen kan dukke op igen') } catch (e) { x.fejl(e) } }}>Vis igen</button></li>)}</ul></section>}
      {r && <section className="kort mt-3.5 p-6 max-md:p-[18px]"><h2>Oprydning</h2><p className="mb-3 mt-1 text-[14px] text-dim">Fund med bogmærke, note, emneord eller opfølgningsdato bliver aldrig ryddet op. Det gør dine egne opslag heller ikke.</p><form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); gem({ oprydning: r }, 'Oprydningen er gemt') }}>
        {([['irrelevant', 'Irrelevante slettes efter'], ['laest', 'Øvrige slettes efter']] as const).map(([k, n]) => <label key={k} className="text-[14px]">{n}<span className="mt-1 flex items-center gap-2"><input className="ind !w-24" type="number" min={7} max={730} value={r[k]} onChange={e => setR({ ...r, [k]: Math.floor(+e.target.value) })} />dage</span></label>)}<button className="kn" disabled={r.irrelevant === i.oprydning.irrelevant && r.laest === i.oprydning.laest}>Gem</button></form></section>}
      <p className="mt-5 text-[13px] text-dim">Bluesky er en offentlig tjeneste med sine egne <a className="inline-flex items-center gap-1 underline underline-offset-2" href="https://bsky.social/about/support/tos" target="_blank" rel="noopener noreferrer">vilkår<ExternalLink size={12} aria-hidden /></a>. Slettes et opslag dér, fjerner Kilderadar teksten, men beholder dine noter.</p>
    </div>
  )
}
