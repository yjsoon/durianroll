# Hawker signs

![Twelve illustrated hawker boards in row order](contact-sheet.png)

The sheet runs left to right, top to bottom. Index 0 is Chicken Rice (#02-22) and 11 is Ice Kachang (#02-33). These are fictional stalls and prices. The playable hall keeps #02-12 through #02-21.

## In the game

The first twelve outer stalls use the boards in sheet order. [The painter](../../../paint-menus.ts) puts them into the same WebP as the ten bilingual aisle signs and sixteen repeatable fascia designs. The [market renderer](../../market-boards.ts) draws the aisle and wings in two batches and keeps the visible boards with their stalls during camera cutaways. Rebuild the shipped artwork with `npm run paint-menus` after installing Noto Sans CJK. Check the assignments with `npm run test-menus`.

## Standalone preview

To view the twelve designs separately, load the HUD fonts and use this snippet in a scene with an empty group. Each 3.472 × 0.754 plane faces local +Z.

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
