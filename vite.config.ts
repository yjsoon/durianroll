import { defineConfig } from 'vite'

// Keep Three's rendering code cacheable when new streets, pickups or UI
// ship. Vite adds the module preload links to the site entry point.
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
          if (id.endsWith('/three/build/three.module.js')) return 'three-webgl'
        },
      },
    },
  },
})
