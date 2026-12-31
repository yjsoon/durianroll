// Production chunk plan for vite.config.ts: keep the trip dispatcher apart
// from the game it starts.
//
// Every chunk's file name carries a hash of its code and of the file names it
// loads. src/main.ts names every lazy trip, so one trip edit renames the chunk
// that holds main.ts. Without this plan that is the whole boot chunk, and
// every lazy chunk that reads shared code from it is renamed in turn.
//
// With it, main.ts is alone in the entry. The code it starts moves, in the
// same order, to a `game` chunk that names no trip. Nothing else moves.
type Info = {
  isEntry: boolean
  importedIds: readonly string[]
  dynamicallyImportedIds: readonly string[]
} | null
type Meta = { getModuleInfo(id: string): Info; getModuleIds(): Iterable<string> }
type Name = (id: string) => string | void

export const dispatcher = /\/src\/main\.ts$/
const plans = new WeakMap<Meta['getModuleInfo'], Map<string, string>>()

function plan(name: Name, { getModuleInfo, getModuleIds }: Meta) {
  // Rollup's execution order: imports before their importer, lazy code last.
  const order: string[] = []
  const boot = new Set<string>()
  const lazy = new Set<string>()
  const seen = new Set<string>()
  const visit = (id: string) => {
    if (seen.has(id)) return
    seen.add(id)
    const info = getModuleInfo(id)
    for (const next of info?.importedIds ?? []) visit(next)
    for (const next of info?.dynamicallyImportedIds ?? []) lazy.add(next)
    order.push(id)
  }
  const entries = [...getModuleIds()].filter((id) => getModuleInfo(id)?.isEntry)
  entries.forEach(visit)
  for (const id of seen) boot.add(id)
  for (const id of lazy) visit(id)

  // A named chunk also takes the unnamed modules its own modules import, the
  // earliest in that order first. Name those too, so that adding `game` leaves
  // every existing chunk with the same modules and the same bytes.
  const chunks = new Map<string, string>()
  const named = order.filter((id) => name(id))
  for (const id of named) chunks.set(id, name(id)!)
  for (const id of named) {
    const queue = [id]
    for (const from of queue)
      for (const next of getModuleInfo(from)?.importedIds ?? [])
        if (!chunks.has(next)) {
          chunks.set(next, chunks.get(id)!)
          queue.push(next)
        }
  }
  // The rest of the boot code. Lazy modules stay lazy: only code that already
  // loads with the entry may join.
  for (const id of boot)
    if (!chunks.has(id) && !entries.includes(id) && !dispatcher.test(id) && id.includes('/src/'))
      chunks.set(id, 'game')
  return chunks
}

export function apart(name: Name) {
  const chunk = (id: string, meta: Meta) => {
    // One plan per build: Rollup passes the same getModuleInfo throughout.
    let chunks = plans.get(meta.getModuleInfo)
    if (!chunks) plans.set(meta.getModuleInfo, (chunks = plan(name, meta)))
    return chunks.get(id)
  }
  return Object.assign(chunk, { plain: name })
}
