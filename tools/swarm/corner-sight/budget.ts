// What the street camera arm may cost on a phone. The arm is Boom's
// outline test plus everything corner-sight adds to it.
//
// The orb's Xeon 2.6 GHz vCPU is taken as four times as fast as one core
// of a mid-range phone for this single-threaded code, so host limits are
// a quarter of the phone limits. That factor is an assumption; no phone
// was measured.
export const phone = {
  /** Whole arm per frame, p95: 6 % of a 60 Hz frame. */
  armMs: 1,
  armMsOnThisHost: 0.25,
  /** Share of that which corner-sight may add to Boom, p95. */
  addedMs: 0.5,
  addedMsOnThisHost: 0.125,
  /** Segment tests per frame, averaged over a drive. */
  raysPerFrame: 60,
  /** Outline questions per frame, averaged over a drive. Boom alone asks one. */
  outlinesPerFrame: 1.6,
  /** Triangles kept around the player: 60 bytes each, 123 kB at the cap. */
  triangles: 2048,
}
