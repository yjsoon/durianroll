import { hash } from './geo'

// Road fleet. Preserve IDs of the earlier models and simulated services.
// Selection is stable when a road leaves the cache and streams in again.
export const moreCars = [
  ['Family saloon', 4.58, 'COE secured!'],
  ['Seven-seater', 4.69, 'Everyone squeeze in!'],
  ['Compact crossover', 4.33, 'Carpark full!'],
  ['Executive saloon', 4.77, 'Orchard Road, please!'],
] as const
export const passengerCar = (k: number) => k === 15 || k === 16 || (k >= 54 && k <= 57)
export const roadVehicle = (k: number) => passengerCar(k) || k === 19 || k === 21
// 24, 27, 34, 36, 44, 53, 110 and 858 serve the airport's basement
// stops in the route snapshot. Include their short workings. A few other
// services have a fixed silhouette, the rest are a simulated mixture.
const airport = new Set(['24', '27', '34', '36', '44', '53', '110', '858'])
const single = new Set([
  '33',
  '42',
  '61',
  '77',
  '92',
  '95',
  '115',
  '135',
  '191',
  '200',
  '201',
  '269',
  '284',
  '307',
  '317',
  '400',
  '401',
  '403',
  '405',
  '518',
  '975',
])
const double = new Set([
  '7',
  '10',
  '12',
  '14',
  '30',
  '51',
  '65',
  '74',
  '80',
  '88',
  '97',
  '98',
  '106',
  '111',
  '123',
  '147',
  '154',
  '166',
  '174',
  '196',
  '197',
  '198',
  '502',
  '960',
])
// Examples informed by LTA's original Sengkang deployments and
// subsequent sightings. A route keeps its silhouette across tile reloads.
const electricServices = new Set(['15', '66', '86', '107', '159', '300', '307', '372'])
export function batteryBus(route: string) {
  return electricServices.has(route.replace(/[A-Za-z]+$/, ''))
}
export function singleDeck(route: string) {
  const number = route.toUpperCase().replace(/[A-Z]+$/, '')
  if (electricServices.has(number) || airport.has(number) || single.has(number)) return true
  if (double.has(number)) return false
  return hash(number) % 11 < 5
}
export const sgBus = 0x89d526,
  comfort = 0x0064cd,
  nightBlue = 0x0042a6
// These families take cues from common local silhouettes. We don't assign
// makes to individual vehicles. The mix is deliberately more varied than
// a literal registration-weighted sample. See /map/TRANSPORT.txt.
export function roadKind(roll: number, id: string) {
  if (roll === 1) return 21
  if (roll === 2) return 15
  const n = hash(id + 'body') % 100
  return n < 23 ? 16 : n < 51 ? 54 : n < 67 ? 55 : n < 87 ? 56 : 57
}
export const paints: Record<number, [number, number, number][]> = {
  15: [
    [comfort, 0x248bf0, nightBlue],
    [0x055dcc, 0x2487ed, 0x0044a1],
  ],
  16: [
    [0xde3734, 0xff5c48, 0x9a1831],
    [0xf2f4f6, 0xffffff, 0xbac6d1],
    [0x2784b5, 0x47b9df, 0x185280],
  ],
  54: [
    [0xc0cbd5, 0xe4ecf2, 0x8e9ba9],
    [0xf9f8ed, 0xffffff, 0xc7d0d1],
    [0x505666, 0x767e8c, 0x353c4b],
  ],
  55: [
    [0xf3f4f4, 0xffffff, 0xbfcbd0],
    [0x303645, 0x455168, 0x181f28],
    [0x8b9299, 0xb1c1c7, 0x606a75],
  ],
  56: [
    [0xb33037, 0xe95346, 0x8b2038],
    [0xfff9ed, 0xffffff, 0xbbc9cb],
    [0x74999e, 0x9dbdb4, 0x33626c],
  ],
  57: [
    [0x202736, 0x424e64, 0x161c26],
    [0x465169, 0x727b90, 0x343d4d],
    [0x989ea4, 0xc1cad2, 0x797f89],
  ],
}
export const bodyVariant = (k: number, id: string) =>
  passengerCar(k) ? hash(id + 'trim') % paints[k].length : 0
// Width and roof height in metres. Camera clearance and collision
// must agree when a boosted durian rolls over a car or a bus.
export function vehicleDimensions(k: number, route?: string) {
  if (k === 19)
    return route && batteryBus(route) ? [2.55, 3.25] : [2.54, route && singleDeck(route) ? 3.24 : 4.38]
  if (k === 21) return [2.05, 2.28]
  return carDimensions(k)
}
export function carDimensions(k: number) {
  if (k === 15) return [1.84, 1.65]
  if (k === 16) return [1.7, 1.46]
  if (k === 54) return [1.79, 1.46]
  if (k === 55) return [1.8, 1.87]
  if (k === 56) return [1.79, 1.61]
  return [1.83, 1.48]
}
