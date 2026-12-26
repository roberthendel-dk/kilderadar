import { Brugerfejl } from '../faelles/typer'

/** Gemmer en fil. Som app på iPhone åbnes delemenuen, fordi en almindelig overførsel ikke har noget sted at lande */
export async function gemFil(navn: string, indhold: BlobPart, type: string): Promise<'gemt' | 'afbrudt'> {
  // Den offentlige demo vises et sted, hvor filer er spærret
  if (__KUN_DEMO__) throw new Brugerfejl('Filer kan ikke hentes i demoen. Det virker i din egen app.')
  const fil = new File([indhold], navn, { type }), app = (navigator as { standalone?: boolean }).standalone === true
  if (app && navigator.canShare?.({ files: [fil] })) {
    try { await navigator.share({ files: [fil] }); return 'gemt' } catch (e) { if ((e as Error).name === 'AbortError') return 'afbrudt' }
  }
  const a = document.createElement('a'), u = URL.createObjectURL(fil)
  a.href = u; a.download = navn; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000)
  return 'gemt'
}
