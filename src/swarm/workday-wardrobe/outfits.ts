// The street already gives every pedestrian a stable outfit number from
// 0 to 3. Outfits 1 and 3 are workday clothes, 0 and 2 stay everyday wear.
// Joggers keep their running kit.
export type Hand = 'canvas' | 'tingkat' | 'packet' | 'paper'
export type Outfit = {
  role: string
  shirt: number
  pants: number
  wear?: 'bib' | 'long' | 'waist' | 'vest'
  // Cloth, contrasting trim, pocket.
  cloth?: [number, number, number]
  check?: boolean
  towel?: boolean
  hand?: Hand
}
const navy = 0x263f68

const work: Record<number, Outfit> = {
  // Market auntie. Her grocery tote stays in the same hand.
  1: { role: 'Rice stall helper', shirt: 0x087f8c, pants: 0x454064, wear: 'bib', cloth: [0xfff0cf, 0xe94f4a, 0xffb93b], check: true },
  3: { role: 'Wet market seller', shirt: 0xf2688a, pants: navy, wear: 'long', cloth: [0xffc52e, 0x1b6f9c, 0xffdc72] },
  // Parasol walker.
  9: { role: 'Lunch run', shirt: 0x8148b2, pants: 0x3c4773, hand: 'canvas' },
  11: { role: 'Kueh stall owner', shirt: 0x1f8f8a, pants: 0x7c3f58, wear: 'waist', cloth: [0xffe9c4, 0xf07f3c, 0xf7b7a5], hand: 'tingkat' },
  // Kopi uncle. The kopi stays in his other hand.
  13: { role: 'Kopitiam uncle', shirt: 0x6fb9dd, pants: 0x4a4350, wear: 'waist', cloth: [0x1f7a5c, 0xffd05a, 0x2c9a74], towel: true },
  15: { role: 'Zi char cook', shirt: 0xf6f1e4, pants: 0x353b57, wear: 'bib', cloth: [0x34508c, 0xffc23d, 0x4a6db0], hand: 'packet' },
  // Commuter. Backpack and lanyard stay on.
  21: { role: 'Estate upkeep crew', shirt: 0x2f5f93, pants: 0x3b4152, wear: 'vest', cloth: [0xff7a26, 0xf6f6e6, 0xd8f04a] },
  23: { role: 'Office takeaway', shirt: 0xd9ecff, pants: 0x3a3f5c, hand: 'paper' },
}

export function workday(style: number, choice: number): Outfit | undefined {
  return work[style * 4 + choice]
}

// Regulars in and around the opening market have numbered IDs which all
// hash alike. Deal their outfits out in turn instead. Everyone else keeps
// the number the wardrobe always gave them.
const deal = [1, 0, 3, 2]
export function marketOutfit(id: string) {
  const n = /^(?:patron|stroll)(\d+)$/.exec(id)
  return n ? deal[Number(n[1]) % 4] : undefined
}
