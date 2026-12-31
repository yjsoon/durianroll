// In 0_-1, these six-metre pedestrian lines are the walkway and lookouts
// on the elevated bridge. The deck and its piers live in footbridges.json.
// Omit the duplicate road paint and water mask at ground level.
export function elevatedHelix(road: [number, string, number[]]) {
  return road[1] === 'The Helix'
}
