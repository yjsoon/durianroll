// An unmarked demo can return to the lone legacy roll. Ordinary loads,
// explicit slot choices and demos with a market save keep their old default.
export function markDemoReturn(
  params: URLSearchParams,
  demo: boolean,
  readSave: (key: string) => string | null,
): boolean {
  if (!demo || params.has('save') || readSave('sgMarketSave') || !readSave('sgSave')) return false
  params.set('save', 'street')
  return true
}
