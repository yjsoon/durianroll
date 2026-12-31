// Optional OSM roof and URA setting matches. See public/map/SKYLINE.txt.
// ID is the same as sky.bin, the streamed footprints and the pickup mask.
export type RoofRecord = [index: number, flags: number, hue?: number]
export const enum Roof {
  Shape = 7,
  Flat = 1,
  Gable = 2,
  Hip = 3,
  Pyramid = 4,
  LeanTo = 5,
  Across = 8,
  Green = 16,
  Metal = 32,
  Clay = 64,
  Solar = 128,
  Pool = 256,
  Pitch = 512,
  Estate = 1024,
  Campus = 2048,
  Hospital = 4096,
}

export class RoofData {
  readonly flags: Uint16Array
  readonly colour: Int32Array
  constructor(size: number, records: RoofRecord[]) {
    this.flags = new Uint16Array(size)
    this.colour = new Int32Array(size).fill(-1)
    for (const [id, tags, hue = -1] of records) {
      this.flags[id] = tags
      this.colour[id] = hue
    }
  }
}
