/** Preview yaw in radians, then one feature worth looking for on each model. */
export const features: Record<number, [number, string]> = {
  71393: [
    2.38,
    'The corner at 63 Robinson Road has a high lobby and a dark glass fa\u00e7ade. Behind it, two matching towers mark the stock exchange.',
  ],
  71397: [
    2.3,
    'Stand at the junction of McCallum Street and Robinson Road and look up at the green glass of number 39.',
  ],
  71403: [
    2.35,
    'The office at 61 Robinson Road backs onto the SGX Centre. In the model, silver ribs frame the building\u2019s blue glass.',
  ],
  71404: [
    -0.74,
    'The old DBS headquarters stands above Downtown Gallery. Look for stacked bands between its concrete piers and a smaller companion across the podium.',
  ],
  71484: [
    2.3,
    'The new UIC office block stands beside a much taller residential tower. The honeycomb screen shades the homes along 5 Shenton Way.',
  ],
  71488: [
    2.3,
    'This 1970s building sits on the bay side of Shenton Way. Shops run along the low floors beneath a single office slab.',
  ],
  71394: [
    -0.74,
    'Unity Towers One and Two share a long glass gallery on Shenton Way. Look for curved fronts and the colourful band between the entrances.',
  ],
  68359: [
    -0.44,
    'Climbers grow up the red mesh skin of this hotel on Peck Seah Street. Look for the open-air gardens between floors.',
  ],
  68360: [
    -0.32,
    'The offices at Tanjong Pagar step back to make room for the homes at Wallich Residence, high above the MRT.',
  ],
  70764: [
    -0.69,
    'This is the older of the two UOB towers. Its new stone cladding matches its taller neighbour.',
  ],
  70766: [
    -2.36,
    'I. M. Pei’s tower on Chulia Street has three banks of windows between two round concrete cores.',
  ],
  71018: [
    -0.39,
    'The taller UOB tower rises above Boat Quay. Follow its stepped corners up to the arches at the top.',
  ],
  71088: [
    -2.74,
    'The former OUB Centre pairs two triangular towers of unequal height in a bright grid of windows.',
  ],
  71092: [
    -0.57,
    'Watch the stone corners recede as this octagon rises. The long sides at the top face a different direction.',
  ],
  71373: [
    -0.9,
    'The giant red and white flower on Market Street is an air intake. Its petals funnel cooler air into the tower.',
  ],
  71375: [
    -2.17,
    'The newer neighbour of the former OUB Centre has a split glass crown above the shopping podium.',
  ],
  71383: [
    -2.0,
    'The silver fins part to reveal the Green Oasis, a four-storey garden in mid-air. There’s a farm on the roof.',
  ],
  71396: [-0.29, 'The glassy penthouse sits at the top of the stepped crown above Tanjong Pagar MRT.'],
  71480: [
    -1.32,
    'The taller of two apartment towers at 1 Shenton Way. Turn it to see blue glass give way to gold.',
  ],
  71481: [-1.32, 'The shorter One Shenton tower has balconies and a gold frame around the top.'],
  71482: [
    -1.58,
    'Look for the Citi sign on the taller of the two towers above The Cube, a covered plaza in Marina View.',
  ],
  71483: [-1.45, 'The Westin Singapore occupies the upper floors of the second Asia Square tower.'],
  71489: [
    -1.54,
    'Three levels of shops cascade down from this office tower towards the park on Cecil Street.',
  ],
  71501: [
    -0.33,
    'A little crane for your collection! This model shows the site mid-build. The finished tower is planned to reach 305 m.',
  ],
  74438: [
    -1.68,
    'The tapering crown and yellow sign behind the Merlion belong to Maybank Tower on Battery Road.',
  ],
  74439: [-1.66, 'Two white towers share a site at 4 Battery Road. The shorter one dates back to 1953.'],
  74440: [-1.52, 'Look for the green folded glass between Battery Road and the waterfront at Collyer Quay.'],
  74441: [
    -1.33,
    'Inside this tower near the river, a living wall called Rainforest Rhapsody holds more than 70 plant species.',
  ],
  74451: [-1.53, 'This Raffles Place tower got a second skin of double glazing in a recent renovation.'],
  74463: [
    -1.8,
    'Find the narrow blue-green glass face on the waterfront side of the taller One Raffles Quay tower.',
  ],
  74464: [-1.16, 'The pale glass narrows to a rounded crown over Collyer Quay. Solar panels top the tower.'],
  74465: [-1.28, 'The broader, shorter half of One Raffles Quay has 29 storeys of office space.'],
  74466: [-1.32, 'Also known as One Marina Boulevard. The NTUC headquarters looks out over the bay.'],
  74476: [
    -1.28,
    'Central Park Tower is the shorter of two curving apartment buildings named for their sail-like roofs.',
  ],
  74477: [
    -1.81,
    'The tip of this 70-storey sail points towards the bay. Its partner stands 30 metres shorter.',
  ],
  74481: [
    -1.36,
    'Built as Hitachi Tower, this building has a round front, bands of pale stone and a slim rooftop mast.',
  ],
  74486: [-1.73, 'This dark glass block faces the waterfront between Collyer Quay and the bay.'],
  74492: [
    -2.51,
    'Look for Standard Chartered above the bay. LeVeL33 brews beer 149 metres above the ground.',
  ],
  74493: [
    -2.34,
    'The DBS tower has the largest office floors of the three Marina Bay Financial Centre towers.',
  ],
  74494: [
    -2.17,
    'Look for HSBC on the tall middle tower. All three office buildings connect to the mall underground.',
  ],
  74495: [
    -1.97,
    'The waterfront apartments of Marina Bay Residences look across the bay to the hotel and its SkyPark.',
  ],
  74500: [
    -1.32,
    'Marina Bay Suites rises behind The Sail. It is one of two residential towers in the financial centre.',
  ],
  74501: [-1.26, 'The office towers curve round a lush central garden called the Green Heart.'],
  74514: [
    -1.39,
    'One high, one low. Between the two office towers, a long sky park sits on top of the podium.',
  ],
  68415: [
    -0.62,
    'NBBJ designed this 33-storey tower on Hoe Chiang Road. Spot the sky terrace above the entrance.',
  ],
  68416: [
    -0.45,
    'A glimpse of the future on Anson Road. This miniature shows the planned tower with a pool in the sky.',
  ],
}

export function cbdStory(index: number): string {
  return features[index]?.[1] ?? ''
}
