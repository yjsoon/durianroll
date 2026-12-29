// A locked-down browser can still play in memory. A normal tab retains its
// free roll across reloads and keeps the trial separate from the free save.
function storage(key: 'localStorage' | 'sessionStorage') {
  const memory = new Map<string, string>()
  return {
    getItem(k: string) {
      try {
        return window[key].getItem(k) ?? memory.get(k) ?? null
      } catch {
        return memory.get(k) ?? null
      }
    },
    setItem(k: string, v: string) {
      memory.set(k, v)
      try {
        window[key].setItem(k, v)
      } catch {}
    },
    removeItem(k: string) {
      memory.delete(k)
      try {
        window[key].removeItem(k)
      } catch {}
    },
  }
}
export const saves = storage('localStorage'),
  session = storage('sessionStorage')
export function savedObject(key: string) {
  try {
    return JSON.parse(saves.getItem(key) || 'null')
  } catch {
    return null
  }
}
