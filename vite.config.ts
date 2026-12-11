import { cpSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Tudo do front mora em frontend/. O protótipo e seus módulos não são importados pelo React,
// então são copiados como estão para build/frontend (em desenvolvimento o Vite já os serve de frontend/).
const arquivosDoPrototipo = ['prototipo.html', 'portfolio-social.png', 'compartilhamento-prumo-g3.png', 'compartilhamento-ana.png', 'compartilhamento-prumo-qa.png', 'compartilhamento-padrao.png', 'plataforma', 'sites-gerados', 'compartilhado', 'prototipos']
const diretorioFrontend = fileURLToPath(new URL('./frontend/', import.meta.url))
const pastaSaida = process.env.NODE_ENV === 'test' && process.env.G3_DIST_TESTE ? resolve(process.env.G3_DIST_TESTE) : resolve(diretorioFrontend, '../build/frontend')

export default defineConfig({
  root: 'frontend',
  publicDir: false,
  build: {
    outDir: pastaSaida,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(diretorioFrontend, 'index.html'),
        siteGenerico: resolve(diretorioFrontend, 'site-generico.html'),
      },
    },
  },
  plugins: [
    react(),
    {
      name: 'copiar-prototipo',
      closeBundle() {
        arquivosDoPrototipo.forEach((item) => cpSync(resolve(diretorioFrontend,item), resolve(pastaSaida,item), { recursive: true }))
      },
    },
  ],
})
