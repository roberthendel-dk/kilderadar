import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  plugins: [
    react(), tailwindcss(),
    // Den offentlige demo får sin egen titel og beskrivelse
    mode === 'demo' && { name: 'demotitel', transformIndexHtml: (h: string) => h.replace('<title>Kilderadar</title>', '<title>Kilderadar demo</title><meta name="claude:search" content="Demo af Kilderadar, et dansk researchværktøj til en lokaljournalist. Et feed med opdigtede opslag fra sociale medier, hvor man læser, gemmer, skriver noter, sætter emneord og datoer, søger og arkiverer. Mørk midnatsblå menu, lilla og limegrønne accenter. Kører kun i browseren.">') },
  ],
  define: { __KUN_DEMO__: JSON.stringify(mode === 'demo') },
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 700 },
}))
