/** Applies integrate.patch to src/main.ts in memory, in either direction,
 * so the test runs the same before and after the patch is integrated. */
import { readFileSync } from 'node:fs'

export const mainUrl = new URL('../../../src/main.ts', import.meta.url)
const original = readFileSync(mainUrl, 'utf8')
const hunks = readFileSync(new URL('integrate.patch', import.meta.url), 'utf8')
  .split(/^@@.*$/m)
  .slice(1)
  .map((hunk) => {
    const lines = hunk.split('\n').filter((l) => /^[ +-]/.test(l))
    const side = (drop: string) =>
      lines
        .filter((l) => l[0] !== drop)
        .map((l) => l.slice(1) + '\n')
        .join('')
    return { before: side('+'), after: side('-') }
  })
const count = (text: string) => original.split(text).length - 1
/** True when the checkout already holds the patch. Throws when the patched
 * lines have since changed and neither side can be found. */
export const integrated = hunks.every(({ before, after }) => {
  if (count(before) + count(after) !== 1)
    throw new Error('src/main.ts holds neither side of integrate.patch exactly once')
  return count(after) === 1
})
/** The entry point's source with the patch (or without it for a baseline),
 * or undefined when the checkout already is that version. */
export function entry(baseline: boolean) {
  if (baseline !== integrated) return
  let source = original
  for (const { before, after } of hunks)
    source = baseline ? source.replace(after, () => before) : source.replace(before, () => after)
  return source
}
