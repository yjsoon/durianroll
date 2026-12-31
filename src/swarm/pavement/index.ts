import { roadVehicle } from '../../fleet'
import type { Item } from '../../items'

/** Origin of a street vehicle: its tyres rest 3 mm over the 0.036 road paint. */
export const carriageway = 0.039

// Traffic follows a mapped road line, so its wheels are on asphalt wherever
// that line goes. The raised paving and planter around Tiong Bahru Market
// are for the props standing on them. Tested by position, their bands lift
// a passing car, and the open-ended one reaches across the island.
// Express traffic takes its height from its own deck. Draw-time only.
export const onCarriageway = (it: Item) => !!it.motion && !it.motion.highway && roadVehicle(it.k)
