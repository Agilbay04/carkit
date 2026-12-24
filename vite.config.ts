import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({ base: './', preview: { host:'0.0.0.0', port:4293, strictPort:true, allowedHosts:['.lhr.life','.trycloudflare.com','.ts.net','.pinggy-free.link','.pinggy.net'] }, plugins: [react(), tailwindcss(), VitePWA({
  registerType: 'prompt', injectRegister: false,
  manifest: { name: 'carkit — Career Toolkit', short_name: 'carkit', description:'CV, lamaran, surat, foto, PDF, dan tanda tangan — langsung di browser.', lang: 'id', display: 'standalone', start_url: './', theme_color: '#f4f6f8', background_color: '#f4f6f8', icons: [{src:'icon-192.png',sizes:'192x192',type:'image/png'},{src:'icon-512.png',sizes:'512x512',type:'image/png'}]},
  workbox: { clientsClaim: true, globPatterns: ['**/*.{js,css,html,woff2,svg,png,bcmap,pfb,ttf,wasm,webmanifest}'], navigateFallback: 'index.html' },
})] });
