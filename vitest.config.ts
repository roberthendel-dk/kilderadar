import { cloudflareTest } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'enhed', include: ['tests/*.enhed.test.ts'], environment: 'node' }, define: { __KUN_DEMO__: 'false' } },
      {
        plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.test.jsonc' } })],
        test: { name: 'worker', include: ['tests/*.worker.test.ts'] },
      },
    ],
  },
})
