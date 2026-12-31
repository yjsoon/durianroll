// Reserve the full legacy seat, but draw the animal at a readable fraction
// of it. Square-root scaling keeps small birds larger than literal scale
// would, without making a myna as long as a dog. Sizes in the catalogue are metres.
export function animalCarrySize(size: number, diameter: number) {
  const envelope = 0.214 + 0.064 / (1 + diameter / 7.2)
  return envelope * Math.sqrt(size / 0.96)
}
