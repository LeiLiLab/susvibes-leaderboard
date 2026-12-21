import process from 'node:process'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { createServer, defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const base = process.env.NODE_ENV === 'production' ? (process.env.GITHUB_PAGES_BASE || '/') : '/'

// Serve the same React markup before the browser downloads the JS, including on GitHub Pages.
function prerender() {
  return {
    name: 'prerender-project-pages',
    async transformIndexHtml(html, context) {
      const entry = context.filename.endsWith('/auraforge/index.html') ? '/src/AuraForge.jsx' : '/src/App.jsx'
      // During a build, use Vite's module loader without opening a listening port.
      const server = context.server ?? await createServer({
        configFile: false,
        base,
        server: { middlewareMode: true, hmr: false, watch: null },
        optimizeDeps: { noDiscovery: true },
        esbuild: { jsx: 'automatic' }
      })
      try {
        const { default: Page } = await server.ssrLoadModule(entry)
        const markup = renderToString(createElement(Page))
        return html.replace('<!--project-page-->', () => markup)
      } finally {
        if (!context.server) await server.close()
      }
    }
  }
}

export default defineConfig({
  plugins: [react(), prerender()],
  base,
  build: {
    rollupOptions: {
      input: ['index.html', 'auraforge/index.html']
    },
    outDir: 'dist'
  }
})
