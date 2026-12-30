import { hash } from './geo'
import type { RowHouse } from './rows'

// Plaster, timber frames, louvres, glazed tiles, deep shadow.
export const schemes = [
  [0xffc3a4, 0x7a322f, 0xc94834, 0x159993, 0x402938],
  [0x81e0d1, 0x126e71, 0xf6fae4, 0x206ea4, 0x163748],
  [0xffde83, 0x176453, 0x50b599, 0xc7663f, 0x293a36],
  [0x92cdf3, 0x23678e, 0xeaf8fc, 0x386c9c, 0x163455],
  [0xff9fb6, 0x9a4156, 0x5ebaa1, 0x328375, 0x652e42],
  [0xc2df92, 0x568350, 0xfcf3cb, 0x31786f, 0x2c4833],
  [0xf8ead1, 0x653521, 0x9a5937, 0x265692, 0x482a29],
  [0xb5b2ed, 0x524270, 0xeae5ff, 0xb2617d, 0x39314f],
] as const
export function finish(r: RowHouse) {
  const key = hash(r.street || r.district) >>> 0
  const id = (Math.imul(r.id, 2654435761) >>> 0) >>> 12
  const coast = r.street === 'Koon Seng Road' || r.district === 'JOO CHIAT' || r.district === 'TANJONG KATONG'
  const bold = r.district === 'LITTLE INDIA' || r.district === 'KAMPONG GLAM'
  const nearRiver = r.district.includes('QUAY') || r.district === 'UPPER CIRCULAR ROAD'
  const decorative =
    coast || r.street === 'Balestier Road' || r.district === 'EMERALD HILL' || r.district === 'BLAIR PLAIN'
  // A common moulding pattern down one street, with small variations.
  const scheme =
    r.street === 'Koon Seng Road'
      ? [4, 1, 2, 3, 4, 5, 7, 1, 0, 3, 2, 5][(r.order ?? r.id) % 12]
      : bold
        ? [1, 0, 4, 3, 2, 5, 2, 7][id % 8]
        : nearRiver
          ? [6, 0, 2, 6, 1, 3, 6, 2][id % 8]
          : (id + key) % 8
  let style: number
  if (r.street === 'Koon Seng Road') style = 2
  else if (r.street === 'Cuppage Road' || r.street === 'Lorong 24A Geylang') style = 3
  else if (r.street === 'Haji Lane') style = id % 3 === 0 ? 0 : 1
  else if (decorative) style = [2, 2, 3, 2, 4, 2, 3, 1][id % 8]
  else if (nearRiver) style = [0, 1, 0, 0, 3, 1, 1, 0][id % 8]
  else if (!r.match && !r.district) style = [4, 5, 3, 5, 4, 0, 5, 1][(id % 3 === 0 ? id : key) % 8]
  else style = [1, 3, 0, 2, 1, 3, 4, 2][(id % 4 === 2 ? key : id) % 8]
  const [wall, frame, louvre, tile, shade] = schemes[scheme]
  return {
    style,
    scheme,
    wall,
    frame,
    louvre,
    tile,
    shade,
    roof: [0xcc5931, 0xe7713b, 0xcd4e27, 0xc85639][id % 4],
  }
}
