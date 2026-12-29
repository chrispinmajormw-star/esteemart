import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

// Every .html file in the project root becomes a page of the website
// (index.html, portfolio.html, contact.html, admin.html, ...)
const pages = Object.fromEntries(
  readdirSync(__dirname)
    .filter((f) => f.endsWith('.html'))
    .map((f) => [f.replace(/\.html$/, ''), resolve(__dirname, f)])
)

// EstemGIS lives in its own folder with clean addresses (/estemgis/explore/ ...):
// every index.html under estemgis/ is a page too
function nestedPages(dir: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) Object.assign(out, nestedPages(full))
    else if (name === 'index.html') out[relative(__dirname, dir).replace(/[\\/]/g, '-') || 'root'] = full
  }
  return out
}
Object.assign(pages, nestedPages(resolve(__dirname, 'estemgis')))

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: pages,
    },
  },
})
