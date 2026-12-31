# Lamp posts

A 24 m bay of white trackside floodlights for the night race. A curved steel mast stands at the origin and carries a laced truss over the road, with six lamp heads 4 m apart. Bays repeat every 24 m, and the lamp spacing carries on evenly across each join.

![Night renders](night.webp)

The top four frames are WebGL 2 in Chromium; the bottom four are LiteRenderer. Each set shows the driving view, the far side of the track, one bay, and the `far` version drawn close up. The road and night lights belong to the preview.

## Use

```ts
import { lamps, pitch } from './swarm/lamp-posts'

for (const part of lamps(far).children as THREE.Mesh[]) {
  const row = new THREE.InstancedMesh(part.geometry, part.material, bays.length)
  row.renderOrder = part.renderOrder
  bays.forEach((matrix, i) => row.setMatrixAt(i, matrix))
  scene.add(row)
}
```

- Units are metres, with ground at y=0 and the road along Z. The bay spans z = -11.7 to 11.7, and the lamps hang near x = -5.4, 9.5 m above the road. Their halos reach down to 8.3 m.
- For the left side of the road, yaw the bay by π. A negative scale would reverse the faces.
- Every call shares geometry and materials. Do not dispose them per bay.
- The truss is straight. On a bend, yaw each bay to the road's tangent at its post. Joins open on the outside of the bend and overlap on the inside, so use the outside on tight corners.
- Steel uses the shared toon material and takes the parent's night lighting. LiteRenderer has a fixed sun, so steel looks brighter there.
- Lamps ignore fog, so they stay visible down the straight. The parent should cull distant bays.

There is no `integrate.patch`: the module needs no shared-file changes.

## Phone budget

| Version | Draws | Triangles per bay | Geometry, shared by all bays |
| --- | --- | --- | --- |
| near | 2 | 474 | 25,428 bytes |
| far | 2 | 90 | 4,716 bytes |

The test caps near at 560 triangles and far at 90. Instancing keeps it at two draws per version for the whole row. There are no textures, lights, shadows or per-frame work. The halo is three flat discs per lamp (one when far), so its cost is blended pixels close to the camera. These are counts, not timings from a phone.

## Check

From the repository root, after `npm ci`:

```sh
node --import tsx tools/swarm/lamp-posts/test.ts
node --import tsx tools/swarm/lamp-posts/render.ts   # rewrites night.webp; needs agent-browser
```

See [SOURCES.md](SOURCES.md) for source notes.
