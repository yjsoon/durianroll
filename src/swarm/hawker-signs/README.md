# Hawker signs

![Twelve illustrated hawker boards in row order](contact-sheet.png)

The sheet runs left to right, top to bottom. Index 0 is Chicken Rice (#02-22); 11 is Ice Kachang (#02-33). These are fictional stalls and prices. The playable hall keeps #02-12 through #02-21.

## Placement in the market wings

Create one atlas for the whole market after the HUD fonts load. Each 3.472 × 0.754 plane faces local +Z. For a selected `[x, z, s]` in `wings.food`, replace the old quad in `market-wings.ts` rather than drawing both at the same depth:

```ts
import * as T from 'three'
import { createHawkerSigns } from './swarm/hawker-signs'

await Promise.all([document.fonts.load('700 93px Fredoka'), document.fonts.load('900 56px Nunito')])
const signs = createHawkerSigns()
for (const [i, [x, z, s]] of wings.food.slice(0, signs.boards.length).entries()) {
  const board = new T.Mesh(signs.boards[i], signs.material)
  board.position.set(x, 2.49, z + 1.485 * s)
  board.rotation.y = s < 0 ? Math.PI : 0
  group.add(board)
}
```

The example uses separate meshes. To retain the wing batch, append transformed plane vertices, UVs and rebased indices to a single geometry with `signs.material`. The UVs already account for the canvas origin and 8 px gutters. Never change the shared map’s offset or repeat. Call `signs.dispose()` once after removing all consumers.

## Check the artwork

Run `node --import tsx src/swarm/hawker-signs/test.mjs` from the repository root. With `npm run local`, open `/src/swarm/hawker-signs/contact-sheet.html` to see the current texture. Capture at 976 × 672 CSS pixels with 2× device scale for the full 1952 × 1344 PNG. The game needs no PNG download.
