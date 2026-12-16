import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/*
 * Link previews (WhatsApp, Instagram, X, iMessage) need the full web address of the share image.
 * On Vercel the site's production address is filled in automatically at build time
 * (VERCEL_PROJECT_PRODUCTION_URL, e.g. your custom domain). VITE_SITE_URL overrides it if set.
 * Locally it falls back to a relative path, which is fine for previewing.
 */
function siteUrl() {
  const raw = process.env.VITE_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || ''
  if (!raw) return ''
  return (raw.startsWith('http') ? raw : `https://${raw}`).replace(/\/$/, '')
}

const shareTags = {
  name: 'plexo-share-tags',
  transformIndexHtml(html) {
    return html.replaceAll('%SITE_URL%', siteUrl())
  },
}

/*
 * Local preview only: run /api/join-waitlist (normally a Vercel function) inside the dev server,
 * using DATABASE_URL from your local .env. Not part of the built site.
 */
const localApi = {
  name: 'plexo-local-api',
  apply: 'serve',
  async configureServer(server) {
    await import('./scripts/dns-fallback.mjs') // some home routers refuse to look up Neon's address
    const env = loadEnv(server.config.mode, process.cwd(), '')
    if (env.DATABASE_URL && !process.env.DATABASE_URL) process.env.DATABASE_URL = env.DATABASE_URL
    server.middlewares.use('/api/join-waitlist', async (req, res) => {
      let raw = ''
      for await (const chunk of req) raw += chunk
      try { req.body = raw ? JSON.parse(raw) : {} } catch { req.body = {} }
      const { default: handler } = await server.ssrLoadModule('/api/join-waitlist.js')
      await handler(req, res)
    })
  },
}

export default defineConfig({
  plugins: [react(), shareTags, localApi],
  // allowedHosts: lets phones on the same Wi-Fi open the preview by this PC's local name (e.g. NeelPeels-pc.local)
  server: { port: 3001, allowedHosts: ['.local'] }
})
