import { useState } from 'react'
import { Brugerfejl } from '../../faelles/typer'
import { kald } from '../lager/api'
import { Logo } from './basis'

export function Login({ satOp, inde, demo, fejl0 }: { satOp: boolean; inde(): void; demo(): void; fejl0: string }) {
  const [n, setN] = useState(''), [fejl, setFejl] = useState(fejl0), [i, setI] = useState(false)
  return (
    <main className="nat grid min-h-dvh place-items-center bg-nat p-5 text-white">
      <div className="w-full max-w-[400px]">
        <Logo />
        {satOp ? (
          <form className="mt-9" onSubmit={async e => {
            e.preventDefault(); setI(true); setFejl('')
            try { await kald('POST', 'login', { noegle: n }); inde() } catch (x) { setFejl(x instanceof Brugerfejl ? x.message : 'Det lykkedes ikke. Prøv igen.') } finally { setI(false) }
          }}>
            <h1>Log ind</h1>
            <input type="text" name="username" autoComplete="username" value="kilderadar" readOnly hidden />
            <label htmlFor="noegle" className="mb-1.5 mt-6 block font-semibold">Adgangsnøgle</label>
            <input id="noegle" type="password" autoComplete="current-password" autoFocus className="ind !border-[#44446a] !bg-[#26263f] !text-white" value={n} onChange={e => setN(e.target.value)} aria-invalid={!!fejl} />
            {fejl && <p role="alert" className="mt-2 text-[#FFB3BC]">{fejl}</p>}
            <button className="kn mt-4 w-full !bg-lime !text-nat" disabled={i || !n.trim()}>{i ? 'Logger ind …' : 'Log ind'}</button>
          </form>
        ) : (
          <div className="mt-9"><h1>Der mangler en adgangsnøgle</h1>
            <p className="mt-3 text-[#C9CADC]">Lav en nøgle, og læg dens hash ind på Cloudflare som Secret med navnet ADGANGSNOEGLE_HASH. Genindlæs så siden.</p>
            {fejl && <p role="alert" className="mt-2 text-[#FFB3BC]">{fejl}</p>}
            <a className="kn mt-5 w-full !bg-lime !text-nat" href="/noegle.html">Lav adgangsnøgle</a></div>
        )}
        <div className="mt-8 border-t border-[#33334F] pt-6 text-[14px] text-[#C9CADC]"><p>Vil du bare se dig omkring? Demoen har opdigtede fund og kører kun i din browser.</p>
          <button className="kn mt-3 w-full !bg-[#33334F]" onClick={demo}>Prøv demoen</button></div>
      </div>
    </main>
  )
}
