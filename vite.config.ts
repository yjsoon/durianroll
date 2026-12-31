import { defineConfig } from 'vite'
import { packedMap } from './tools/pack-map'
import { apart } from './tools/swarm/travel-cache/chunks'

// Keep Three's rendering code cacheable when new streets, pickups or UI
// ship. Vite adds the module preload links to the site entry point.
export default defineConfig({
  plugins: [packedMap()],
  build: {
    rollupOptions: {
      output: {
        // main.ts names every lazy trip. `apart` leaves it alone in the entry
        // and puts the game it starts in a chunk that a trip edit won't rename.
        manualChunks: apart((id) => {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
          if (id.endsWith('/three/build/three.module.js')) return 'three-webgl'
          // Isolate the infrequently updated surveys and models from the
          // entry chunk. Keep Vite preloads and all lazy worker reads intact.
          const name = id.split('/src/')[1]
          if (!name) return
          if (/^(wayfinding|neighbourhoods)\.json$/.test(name)) return 'streets'
          if (name === 'kerb-shifts.json') return 'kerbs'
          if (/^(mrt|footbridges|changi|lanes)\.json$/.test(name)) return 'transport'
          if (name.endsWith('.json')) return 'places'
          // Keep the two views of a dog's stride in the same module graph.
          // Otherwise wildlife pulls the entire buildings bundle back into
          // miniatures just to get the paw offset while buildings uses wildlife.
          if (name === 'swarm/paw-steps/gait.ts') return 'miniatures'
          // The bay, sky and facade lighting also serve the separate night lap.
          // Race weekend stays lazy until the player reaches the pits at night.
          if (/^night\/(bay-lights|lights|offices|sky|streets|windows)\.ts$/.test(name)) return 'lighting'
          // Let Rollup place the small movement helpers with their users.
          if (/^(hud|atlas-view|radar|guide)\.ts$/.test(name)) return 'guide'
          // Wildlife and woodland need the walker catalogue and canopy art.
          // Group them with the models to avoid imports from guide and buildings.
          if (
            /^(art|geo|neighbours|park-canopy|stencil|signs|fleet|vehicles|people|animals|sand-crab|durian|estate|snacks|kopitiam|fig|mrt-art|mrt-data|bus-body|coachwork|playground|platform|shelter|woodland|ground-paint|visible-rows)\.ts$/.test(
              name,
            )
          )
            return 'miniatures'
          if (
            /^(cbd[-.]|civic[-.]|props\.|malls\.|orchard\.|crossings\.|erp-art\.|corner-art\.|districts\.|changi\.|landmarks\.|market-shell\.|market\.|streetscape\.)/.test(
              name,
            )
          )
            return 'buildings'
        }),
      },
    },
  },
})
