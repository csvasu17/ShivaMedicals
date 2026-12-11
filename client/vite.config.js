import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Content-Security-Policy for production builds. The staff login token lives in
// localStorage, so the main defence is stopping injected scripts from running
// (script-src 'self') and from sending data anywhere except our own API (connect-src).
// Applied only to `vite build`, because the dev server relies on inline scripts for HMR.
function cspPlugin(apiUrl) {
  let apiOrigin = '';
  try { apiOrigin = new URL(apiUrl).origin } catch { /* no API URL configured */ }

  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    `connect-src 'self' ${apiOrigin}`.trim(),
    `media-src 'self' data: blob: ${apiOrigin}`.trim(),
    "frame-src https://www.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')

  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
      { tag: 'meta', attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' }, injectTo: 'head-prepend' },
    ],
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), cspPlugin(env.VITE_API_URL || 'http://localhost:6001')],
    server: {
      port: parseInt(env.VITE_PORT) || 6000,
      strictPort: true
    }
  }
})
