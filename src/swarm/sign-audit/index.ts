import type { Carriageway, Junction } from '../../expressways'

export function exitDestinations(onwards: Carriageway, exit: Junction) {
  const choice = exit.choice
  let first = choice?.name
  // A collector can rejoin this very carriageway. Its merge code is a
  // routing label; use the mapped destinations for the roadside panel.
  if (
    choice?.road.merge?.road === onwards &&
    first === onwards.code &&
    exit.towards.length &&
    !exit.towards.includes(onwards.code)
  )
    first = undefined

  // TPE (SLE) Exit 9 reaches Punggol Rd before the traced collector
  // continues to Sengkang East Rd. Exit 10 joins that collector downstream.
  const signed = exit.node === 135079181 ? 'Punggol Road' : undefined
  return [...new Set([signed, first, ...exit.towards, exit.name].filter((s): s is string => !!s))].slice(0, 2)
}
