import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { resolve } from 'node:path'

const APP_VERSION = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || String(Date.now())

const versionFilePlugin = () => ({
  name: 'medlocker-version-file',
  closeBundle() {
    const distDir = fileURLToPath(new URL('./dist', import.meta.url))
    mkdirSync(distDir, { recursive: true })
    writeFileSync(
      resolve(distDir, 'version.json'),
      JSON.stringify({ version: APP_VERSION, builtAt: new Date().toISOString() }, null, 2),
      'utf-8'
    )
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), versionFilePlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
  },
})
