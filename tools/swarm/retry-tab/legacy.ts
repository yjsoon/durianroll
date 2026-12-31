// Negative control for a pending write. A plain queue blindly replays each
// rejected value and lets reads see the older stored value in the meantime.
export class Backlog extends Map<string, string> {
  constructor(private readonly area: () => Storage) {
    super()
  }
  newest() {
    return undefined
  }
  retry() {
    for (const [key, value] of this) {
      try {
        this.area().setItem(key, value)
        this.delete(key)
      } catch {
        // A full store leaves the write pending.
      }
    }
  }
}
