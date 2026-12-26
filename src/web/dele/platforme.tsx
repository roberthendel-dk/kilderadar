import { createContext, useContext } from 'react'
import type { Platform } from '../../faelles/typer'
import { PLATFORMNAVN } from '../../faelles/link'
import { MAERKER } from './maerker'

export const Platforme = createContext<Platform[]>([])
export function usePlatform(id: string): { navn: string; farve: string } {
  const p = useContext(Platforme).find(p => p.id === id)
  return { navn: p?.navn ?? PLATFORMNAVN[id] ?? 'Anden platform', farve: MAERKER[id]?.farve ?? p?.farve ?? '#5C5D73' }
}
