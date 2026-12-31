import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
// @ts-expect-error plain JavaScript build helper
import { darkThemeCss } from './scripts/dark-theme.mjs'
import { THEME_HEAD_SCRIPT } from './src/lib/theme'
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

// Light / dark look for every page (src/lib/theme.ts): the dark styles are worked
// out from the colour classes in src/ at each build, and a tiny script in every
// page's <head> applies the visitor's choice before the page draws. Pages that are
// documents to print or save stay light.
const DOCUMENT_PAGES = ['certificate.html', 'company-profile.html', 'document.html', 'ops-report.html', 'portfolio-book.html']
// Each page belongs to a division, which sets its accent colour (src/index.css):
// estemsol (web) #3BCBF2, estemsol edu #7C63D6, estemart #E5A323, EstemGIS #159B83.
// Shared account pages follow ?side= (see THEME_HEAD_SCRIPT).
const EDU_PAGES = ['training.html', 'course.html', 'register.html', 'my-training.html', 'learn.html', 'teach.html', 'builder.html']
const MARKET_PAGES = ['freelancers.html', 'freelancer.html', 'jobs.html', 'market.html']
const divisionOf = (file: string) => {
  const f = file.replace(/\\/g, '/')
  if (f.includes('/estemgis/')) return 'gis'
  const name = f.split('/').pop() || ''
  if (EDU_PAGES.includes(name)) return 'edu'
  if (MARKET_PAGES.includes(name)) return 'market'
  return 'web'
}
function estemsolTheme() {
  const out = resolve(__dirname, 'src/styles/dark-theme.css')
  const write = () => {
    const next = darkThemeCss(__dirname) as string
    let prev = ''
    try {
      prev = readFileSync(out, 'utf8')
    } catch {
      /* first build */
    }
    if (prev !== next) writeFileSync(out, next)
  }
  return {
    name: 'estemsol-theme',
    buildStart: write,
    transformIndexHtml(html: string, ctx: { filename: string }) {
      const tagged = html.replace('<html', `<html data-division="${divisionOf(ctx.filename)}"`)
      if (DOCUMENT_PAGES.some((n) => ctx.filename.replace(/\\/g, '/').endsWith('/' + n))) return tagged.replace('<html', '<html data-no-theme')
      return tagged.replace(/<head>/i, `<head>\n    <script>${THEME_HEAD_SCRIPT}</script>`)
    },
  }
}

export default defineConfig({
  base: '/',
  plugins: [estemsolTheme(), react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: pages,
    },
  },
})
