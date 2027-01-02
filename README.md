# Durian Roll

[Play Durian Roll](https://durianroll.tk.sg/) · [Race at Marina Bay](https://durianroll.tk.sg/?trip=night-lap) · [Roll after dark](https://durianroll.tk.sg/?night=1) · [Watch the full run](https://durianroll.tk.sg/?watch=full) · [Illustrated guide (PDF, 13 MB)](https://durianroll.tk.sg/guide.pdf)

Roll a 60 cm durian through the upstairs food centre at Tiong Bahru Market. Pick up a packet of tissues, a kopi peng and a plate of chwee kueh, then head down the ramp to Seng Poh Road. Objects can stick when their size is at most one quarter of the durian’s diameter. Walkers step aside while you’re small. At 6.24 m you can pick up the market auntie, and at 7.16 m you can take a whole queue at a bus stop. Watch them wave and kick as they roll past.

The SkyPark sets Marina Bay Sands’ size at 340 m, so it first fits at 1.36 km. Collect the hotel and grow to 1.6 km to start island hopping. Pick up 21 named offshore islands and finish with mainland Singapore. Bonuses help you reach each new threshold at sea. Above 1.9 km, the visible model grows logarithmically to leave room for the coastline. The number in the HUD and the island comparison chart still use the actual diameter.

[![A spiky yellow-green durian between the tables at Tiong Bahru Market](docs/images/market.webp)](https://durianroll.tk.sg/)

[Controls and modes](#play) · [Gallery](#places-to-try) · [Build and checks](#build-and-checks) · [Map data](#world-and-limitations) · [Simulation notes](docs/architecture.md) · [Playtest checklist](docs/playtest-checklist.md)

The [team index](docs/team-index.md) points to the code and focused tests for all 135 integrated branches. The [first three](docs/expeditions.md), [next ten](docs/swarm-results.md) and [next twenty](docs/twenty-teams.md) also have their original expedition notes. Treat old patch files as historical references.

Open [durianroll.tk.sg](https://durianroll.tk.sg/) on your phone and choose **Add to Home Screen** in the browser’s menu. On iPhone, use the Share menu. Some launchers let you press and hold the icon for the Night Lap, Free Play or the full replay. An internet connection is required to load the game and stream new places. Progress is local to the browser or installed app.

## Run locally

Use Node.js 24 with npm. The map, models, effects and fonts ship with the repository. No API key, database or map download is required.

```sh
git clone https://github.com/yjsoon/durianroll.git
cd durianroll
npm ci
npm run local
```

Open the address printed by Vite. The game needs localhost or HTTPS to load its map workers. For a production build use `npm run build`. Releases go through Amp to [Cloudflare Workers Static Assets](docs/cloudflare.md) at **durianroll.tk.sg**. A push to GitHub alone leaves the live game unchanged.

## Play

New players start in **Free Play**. Tap the clock or press **F** to switch between slower growth and **Turbo** for faster growth and movement. Both count up from your first move. Switching keeps your pickups, size and elapsed time. Your device remembers your choice, and saved rolls resume at their own pace.

Choose **Pause → Start size rally** to race from one size to the next. Each target has its own time budget, shorter in Turbo. Switching pace keeps the same fraction of time left. A miss costs only that check mark. Reach the size to begin the next leg with a fresh timer. You can end the rally in Pause and keep exploring.

For the original four-minute race, choose **Pause → Switch to Countdown** before four minutes have elapsed, outside a rally. Time already spent rolling counts. Tap the clock to leave the race or choose **Continue in Free Play** at zero. Escape pauses play. When the four minutes end, Auntie Gao of the Gao Gao Breakfast stall leaves an order chit on the result with one remark about what that roll picked up.

One original tune plays through a roll and grows with the durian. A spoon taps a kopi glass under the plucked melody in the food centre. Bass and percussion join on the street, a horn pad at 100 m, and the horn answers with the opening phrase at half speed once you head out to sea. **Pause → Turn music off** silences the tune and keeps every effect. **Volume** and the sound button still cover both.

Three sounds were recorded in Singapore. A lunchtime food court crowd fills the food centre, a koel calls every minute or two while the durian is small, and the door-closing warning of a North East Line train sounds before a train leaves an MRT platform. Woks, cleavers and cutlery sound from the stalls, and the nearest crossing ticks while its green man shows. Those seven clips come from [Straits Rush](https://github.com/agrimsingh/straits-rush) by Agrim Singh, and the tick is synthesised. See [the credits](public/map/CREDITS.txt).

Open **Pause → Watch & play** for eight short rides. Take over with a movement key, the left stick, **A** on a controller or **Play now**. Return to your saved roll from Pause. A ride starts muted and accepts a sound change without overwriting your normal sound preference. The two longer guided runs are also here. Use **B** on a controller to leave a replay.

Press **N** or use **Pause → Switch to night** to turn on the street lamps. Look up at the office floors around Raffles Place, then roll past the floodlit pit building at Marina Bay. Your day or night setting stays on this browser. A shared night link works for one visit.

**Marina Bay Night Lap** is always under lights. Start with **Enter** or **W**. You accelerate automatically. Use **A/D** or the arrow keys to steer, **S/↓** to brake and **Space** to boost. On a phone, drag sideways and use the two pedals. On a controller, steer with the stick or D-pad, brake with B or LT and boost with A or RT. Slip in behind a rival for charge. Sweep all three snacks in a row for a bigger kick. Finishing earns a stamp in any position. Try to beat your own ghost next time.

Choose **Day trips** from Pause or Time trials. The sixteen outings have their own clocks. Filter by **To try** or **Stamped**. You can collect one stamp per trip and keep exploring or choose **Back to my roll**. The programme remembers your market or street slot. Departures, interiors, course layouts and timing challenges are illustrated or simulated. See the [trip sources](public/trips/SOURCES.txt) for real places and data.

Choose **One Good Roar** from Time trials for a three-minute gamble at Merlion Park. The first lion you roll up banks your score and ends the run: a keyring, the cub at 9.28 m or the Merlion itself at 34.4 m. Only the biggest lion you can lift counts. Keyrings stop counting at 4.3 m, when they are too small to catch, and the cub stops counting once the Merlion fits. Run out of time without a lion and nothing is banked. The best lion and its time are kept in the browser. Your saved roll is untouched.

Choose **Neighbourhood walks** from Pause or Time trials for twelve short, untimed visits. The pictures light up as you collect the things pictured. A completed walk awards 500 points and leaves a tick in the menu. You can keep rolling or choose **Back to my roll** to return to your saved game. You can find all twelve groups in an ordinary game too. In the Singapore map, choose **Walks** or search for a name like “monkeys”. Use **Jump** to bring your current durian, **Start walk** to take the challenge or **Route link** to copy a fresh start.

| Route | What to expect |
| --- | --- |
| `/` | Continue your roll, or start among the Tiong Bahru food stalls |
| `/?night=1`, `/?night=0` | Try the usual roll at night or in daylight for this visit |
| `/?flags=1`, `/?flags=0` | Hang National Day flags along HDB corridors and banners on street lamps, as the game does through August, or take them down for this visit |
| `/?trip=night-lap` | Start sixth and chase five cars around Marina Bay in a single night lap. Return to your saved roll from the race menu |
| `/?pace=free` | Explore with a count-up timer |
| `/?pace=turbo` | Grow and move faster without a time limit |
| `/?pace=countdown` | Use the four-minute clock with the time already played deducted |
| `/?trip=orchard-underground` | Start outside Exit 7 at ION. Take a train out and back, transfer between NS22 and TE14, then roll out the other end |
| `/?trip=jewel-interior` | Find a gold suitcase on each belt, pick up three orchids and face the Skytrain from the blue circle. Leave for Changi with your haul |
| `/?trip=river-run` | Follow the quays to the Fullerton, gathering pepper, tea, silk and a letter. Dive into a moving wake for a 12-second speed boost |
| `/?trip=river-run&return=giant` | Bring eight bumboats back to Robertson Quay with a 48 m durian. Wait for the last boat to approach or double back for it |
| `/?trip=skyville` | Enter the centre lift at SkyVille. Find the ixora on 36, the frangipani on 47 and take a little apartment block back down |
| `/?trip=little-india` | Roll up a curry puff, bandung and sugarcane. Serve the three tables. Cross the gold bell for a 17-second tray return |
| `/?trip=supertrees` | Collect all three colours on the ground or on the raised Skyway. Five orchids on the sky route can unlock a splash landing |
| `/?trip=container-port` | Ride the crane, move the gold container onto the ship and catch a tug’s wake. Use keys 1–4 for bays and F to cast off |
| `/?trip=junction-rally` | Press X for cruise, then Z at ECP exit 14 and KPE exit 2B. Continue to PIE exit 15A for the CTE |
| `/?trip=seletar` | Hold the three viewing spots as the aircraft pass. A flypast rewards all three sightings |
| `/?trip=kopi-lab` | Serve three iced drinks. Bring a Kopi O kosong, a Kopi and a Kopi C to the bell for the bonus round |
| `/?trip=trick-lines` | W for the kerb, then W+D for Jade or W+A+Shift for Coral. Turn at the cue and aim for the centre |
| `/?trip=soundwalk` | Follow the fan, gate, crossing and shelter by sound or visual rhythm. Finish with service 33 at stop 10149 |
| `/?trip=mandai-wings` | Find three birds at Bird Paradise, then catch a gust above the canopy |
| `/?trip=kallang-wave` | Boost through three lines, score and roll a victory lap at the National Stadium |
| `/?trip=southern-ferry` | Catch the boat at Marina South Pier and pack a picnic before the tide turns |
| `&return=giant` | Append to River Run, Container Shuffle, Supertree Grove or Seletar for the larger return route |
| `/?walk=merlion` | Follow the souvenirs to the fountain. Look behind the statue for the Merlion cub, or swim through the jet for a shower. |
| `/?roar=1` | One Good Roar. Dodge the keyrings on the same promenade and bank the biggest lion you can in three minutes |
| `/?walk=macritchie` | Gather fallen fruit at the Prunus trail junction, then roll up three long-tailed macaques |
| `/?walk=cats` | Pick up five different community cats along Seng Poh Road |
| `/?walk=orchard` | Grow past 6.24 m in the crowd near Paragon and roll up eight shoppers |
| `/?walk=dogs` | Meet a corgi and a Singapore Special in Bishan–Ang Mo Kio Park |
| `/?walk=birds` | Find a rock pigeon and a Javan myna at Bukit Ho Swee |
| `/?walk=chickens` | Look for the junglefowl hen and rooster in Pearl’s Hill City Park |
| `/?walk=otters` | Gather four otters along the wooden promenade at Bayfront |
| `/?walk=siloso` | Find the pail, beach ball, swim ring and sandcastle on both sides of the lagoon |
| `/?walk=tekong` | Book out on Pulau Tekong. Collect a mess tray, field bottle and kitbag, then return for the bunks at 8 m and the ferry at 96 m |
| `/?walk=dragon` | Follow the rainbow hoops at Toa Payoh Dragon Playground. Pick up a gasing and kuti-kuti to reach the 68 cm needed for the zero point rope |
| `/?walk=satay` | Roll between the charcoal grills on Boon Tat Street beside Lau Pa Sat. Collect sugarcane juice, ketupat, peanut sauce and satay to reach the 1.56 m food tray threshold |
| `/?postal=162078` | Take the covered passage at 78 Moh Guan Terrace and look back from the courtyard |
| `/?at=1.2902363,103.8533493&heading=116.88&d=3.55` | Look for the heritage rain tree on Connaught Drive across from the Padang |
| `/?bus=33&stop=10141` | Meet service 33 for Kent Ridge. Change the stop to 10149 for Bedok |
| `/?at=1.2867373,103.8596777&heading=0&d=2.2` | Follow the gap in the Bayfront railing, coast and reverse back onto the boards |
| `/?at=1.2865826,103.8547133&heading=338.801&d=2.85` | Swim straight into the jet at Merlion Park |
| `/?at=1.2888526,103.8630715&heading=0&d=2.4` | Look for Garden Path at the Singapore Flyer and follow the souvenirs beneath the wheel |
| `/?at=1.2865917,103.8594863&heading=211.776&d=3.9` | Roll through the lilies towards ArtScience Museum. Try it at 60 cm to bounce off the podium |
| `/?park=Bishan-Ang+Mo+Kio+Park` | Start small on a park path. The map’s **Parks** filter lists 73 visits. Each has a shareable route link. |
| `/?park=East+Coast+Park` | Begin at 60 cm on the coast and follow the line of little pickups |
| `/?park=Singapore+Botanic+Gardens` | Visit the Botanic Gardens in Free Play without touching the market save |
| `/?play=kueh` | Pick up four kinds of kueh on Joo Chiat Road and bring them back to the takeaway box |
| `/?row=Koon+Seng+Road` | Face the pastel houses in Katong. Turn around to see the other row |
| `/?row=Joo+Chiat+Road` | Roll freely along a five-foot way, one of 75 kueh trails |
| `/?play=hoops` | Shoot a basket at Tiong Bahru. A 98 cm durian can take the ball |
| `/?play=football` | Play at Toa Payoh. Keep the shot under the bar and collect the ball at 88 cm |
| `/?play=slide` | Climb the steps behind Tiong Bahru Market and ride the slide |
| `/?cable=faber` | Roll on the wire from Faber Peak through HarbourFront Tower Two to Sentosa. Ring 39 bells on the way |
| `/?cable=sentosa` | Switch wires over the hills between Sensoryscape and Siloso Point. Try for all 21 bells |
| `/?port=1` | Start a 196 m durian off Pasir Panjang. Collect a fast ferry, a stack of containers, a quay crane and a feeder ship in any order |
| `/?watch=ferry` | Chase a fast ferry with a 9 m durian. Take over the controls at any point during the 24-second ride |
| `/?changi=1` | Catch three types of aircraft in a separate, untimed outing with a 175 m durian |
| `/?at=1.27850,103.84966&heading=30&d=2` | Start a separate roll on Shenton Way facing north-east, with a 2 m durian |
| `/?sign=Sennett+Ave`, `/?sign=Seng+Poh+Road` | Face a street name with an 81 cm durian. Full names and local abbreviations both work. Your saved roll stays separate |
| `/?road=PIE`, `/?road=Orchard+Rd` | Start a separate roll on an expressway or a named road |
| `/?road=Benjamin+Sheares+Bridge&cruise=1` | Head towards Marina Bay. Add `+Changi` to the name to face east |
| `/?road=PIE+Exit+12+Tuas&cruise=1&exit=1` | Take the slip road towards KPE |
| `/?road=KPE&cruise=1`, `/?road=Chin+Swee+Tunnel&cruise=1` | Start near a tunnel mouth or inside a tunnel |
| `/?road=West+Coast+Hwy+East&cruise=1` | Cruise along the 5.27 km eastbound West Coast Highway viaduct |
| `/?road=Merdeka+Bridge&cruise=1`, `/?road=Esplanade+Bridge+South&cruise=1` | Cross the Kallang Basin or head towards the CBD |
| `/?road=Fort+Canning+Tunnel&cruise=1` | Follow Fort Canning Link under the hill |
| `/?road=TPE+Exit+11+SLE&cruise=1&exit=1` | Turn onto Seletar Link |
| `/?road=TPE+Exit+2+Tampines+Ave+7+SLE&cruise=1&exit=1` | Choose the SLE-bound Exit 2 for Tampines Avenue 7 |
| `/?road=TPE+Punggol+Rd+SLE&cruise=1&exit=1` | Turn at the Punggol Road junction without a mapped number |
| `/?road=ERP+ECP&cruise=1` | Roll under an Electronic Road Pricing gantry near the city |
| `/?road=Eco+Link&cruise=1` | Head north on the BKE and drive under the planted bridge between the reserves |
| `/?road=Mandai+bridge`, `/?road=Bidadari+bridge` | Look up at the other two wildlife crossings. Roll forward to pass underneath |
| `/?road=Bedok+arch&cruise=1` | Follow the PIE west under the red arch at Bedok Town Park |
| `/?road=CTE+Exit+6+AYE&cruise=1&exit=1` | Turn off the southbound CTE towards Bukit Timah Road |
| `/?road=Helix`, `/?road=Henderson+Waves` | Look across Marina Bay or up from Henderson Road |
| `/?mall=ION+Orchard`, `/?mall=Bugis+plus` | Visit the canopy outside ION or the white faceted screen on Victoria Street |
| `/?postal=521619` | Start at Block 619A, Tampines Street 61. Hold W to roll through the void deck in a separate Free Play session |
| `/?trial=0`, `/?trial=1`, `/?trial=2` | Race to 3 m, 48 m or 1.2 km |
| `/?watch=lunch` | Cross with the lunchtime crowd as service 33 arrives at Tiong Bahru |
| `/?watch=rank` | Look for the taxi changing to HIRED beside Orchard Central |
| `/?watch=train` | Start behind an elevated train in Queenstown and peel off the cars in order |
| `/?watch=troop` | Watch a macaque drop fruit beside the MacRitchie boardwalk |
| `/?watch=bugis` | Start on Victoria Street and roll under the shopping link. Take over at any point during the 22 seconds |
| `/?watch=shenton` | Visit the café and footbridge on Shenton Way. Take control at any point in 24 seconds |
| `/?watch=deck` | Roll through Block 619A. Take over during the 18-second route or after the turn back |
| `/?watch=full` | Follow a guided roll to the very last island |
| `/?watch=mbs` | Watch the short version with a close-up of the SkyPark |

- Roll with WASD or the arrow keys. Drag or press Q and E to look. Use the wheel or + and − to zoom. R returns to the arrival heading. Tap T to look back. Drag up to see the skyline. The pause menu has a steady camera option. Hold Shift or Space to boost.
- Hold a direction for about four seconds to build momentum. Take a wide turn to carry that speed, ease off to coast or reverse to brake. A full run gives you 49% extra speed on the street and a gentler increase between tables and at sea. Boost still works on top. Steady camera removes the lens change and speed streaks.
- At Bayfront, keep rolling after finding the otters. Let go in the water and watch the durian bob. It coasts farther here and turns in a wider arc. Pull back to brake, then steer into the bank to climb out. You can still pick things up while floating.
- On a touchscreen, drag the left side to roll and the right side to look around. Drag farther on the left to boost. Double-tap on the right to turn around.
- Standard gamepad 🎮 · Tap any button and release to connect. Roll and look with the left and right sticks. Boost with A or RT, Flick with X, turn with B, reset the camera with the right stick button. Use the D-pad to zoom (left or right) or to move through menus. A selects and B closes. Menu pauses, View opens your collection and Y opens the map. LB toggles Cruise and RB takes an exit. Vibration is optional in Pause on compatible controllers. The right stick spins a model. LB and RB browse the turntable. The browser may restrict gamepad access in embedded pages.
- Try a **Flick** in the first aisle. Hold B or rest a finger on the right side before touching the left stick. Aim with the movement controls and release when the ring turns mint. Collect three different kinds of things in one dash for 300 points. Pull back to brake. Low obstacles give you a ramp and tall ones knock you back. Flick works on land outside cruise and slide rides.
- Too small to take a 56 cm crate? Roll into it at the market or beside the delivery bay. There’s a chance to catch loose fruit on its second bounce. Look for pomelo, pineapple, mandarin and watermelon to complete **Fruit basket**. The crate still needs a 2.24 m fruit.
- M, the minimap and the location name open the map. Drag to pan. Pinch, scroll or use the buttons to zoom. Tap a place to track it on the compass or jump there. Select **Roads**, zoom in and tap a road or its name to choose a particular stretch. The arrow shows which way you will face. The gold dots on the small map mark eligible pickups. At sea, gold diamonds on the large map mark islands you can collect now. The list shows the required size for the others.
- On **Map → Parks**, try `Bishan` or `Jurong Lake`. Start a 60 cm park outing from the **Route link** or jump with your current load. Collect the frangipani, saga seeds and ixora for **Park treasures**. The ice cream in rainbow bread, ice pop and picnic basket complete **Picnic break**.
- Choose a search result in **Map → Roads** and tap **Route link** to copy the approach. A fresh outing can follow an exit, cruise along a carriageway or start on a street. Use **Share my view** for your current position, size and heading instead. Both preserve your saved roll.
- Tap **Cruise** or press X on an expressway or mapped crossing with a durian up to 3.9 m wide. A or D steers, S brakes, X stops and Shift boosts. On touchscreens use the left stick to steer and tap the speed to stop. Opening a `?road=` link starts a separate Free Play outing with a 2 m durian.
- Tap an **exit** or press **Z** in Cruise to take the next signed turn. Tap again to cancel before the fork. The durian follows the turn and either joins another carriageway or returns control at the local street. Steer around slower traffic or wait behind it.
- Countdown suggests a route on the small map. Follow the dashed line, turn towards each compass prompt and boost up low roofs. A pin you choose takes priority. Pause and choose **Hide route hints** to find your own way.
- Try **Flats** in the map. Search `Blk 71 Seng Poh Rd`, `174 Lor 1 TPY` or a six-digit postal code. Pick a result for its completion year, number of storeys and pickup size. **Jump** moves your current durian. Opening a postal link starts a separate 85 cm durian and keeps your main save intact.
- Choose **Shophouses** on the map. Try Emerald Hill Road for a view of the street, or Arab Street for a sheltered kueh trail. Jump onto a trail at 1.6 m or smaller. **Route link** lets a friend start on the same tiles with a fresh durian.
- Choose **Void decks** on the map to find a shortcut under a block. Jump there at 2.5 m or smaller and head for the tissue packets, drinks and snacks by the lift. Extra growth waits until you clear the opposite wall or roll back out. Try `/?postal=570308` in Bishan.
- Search the map for a street sign, shop, monument or heritage tree. **Share my view** makes a link with coordinates, bearing and diameter up to 1,600 m. A shared view has its own Free Play session. It leaves the main save alone.
- The Bus stops directory accepts names, codes and numbers together. Try `33 10141` for Kent Ridge at Blk 18 or `106 03509` for Shenton Way at Bayfront. Green service numbers start a simulated arrival. Grey numbers are directory entries. Send a particular departure with the share button or try `?bus=86&stop=54247`. The link starts a 1.15 m Free Play outing and keeps your main save. With just a bus number, the game selects a stop. The hawker directory searches 122 NEA centres by name.
- Choose **Cable car** from Pause or Time trials. Tap either side of the screen or press ← and → to change wires. Gold goes left, jade goes right. You roll on your own once you start. Hold ↑ to go faster, ↓ to brake or Space to boost. Try to beat your best bell count on each line. The bells join your collection and your regular roll stays saved.
- **After school** in the pause menu starts a separate, untimed outing. Roll straight ahead to shoot. Collect the ringed drinks and snacks until the ball fits. Score once for **500 points** and roll up your match ball for **500 more**. On the slide, roll straight up the steps and release at the top. Use **Back to my roll** to return to your saved game.
- In **Kueh run**, boost along the covered walkway on Joo Chiat Road. After all four flavours, tap T or double-tap on the right to turn back for the pink box. You need a diameter of 72 cm to take it. The full box scores **500 points**, with **250 extra** for finishing within 20 seconds.
- Out exploring, you can kick loose basketballs and footballs before you are big enough to collect them. Line up behind the ball. Glancing contacts make angled shots, and the posts, rim, backboard and nearby buildings can send the ball back. The first score per ball is worth **500 points**.
- In the market, **chope a seat** by collecting tissues, then pick one meal. Match kaya toast with sugarcane juice, or a curry puff with kopi or bandung. Follow the tray arrow and brush past the trolley for **150 points**. The order is optional. If you back into the rear wall, follow the arrow down the aisle.
- Clip a bolted seat or a table while small. A drink flies off. Turn toward its landing ring to catch it for **180 points** before the first bounce. If you miss, you can still pick it up on the floor. Each table serves one drink this way.
- A loose red stool sticks out into the first aisle. It skids in the direction you hit it. The fixed seats stay put. Trolleys and tray carts roll farther along their wheels. Let the stool catch your side, collect drinks until you reach **1.84 m**, then follow the green arrow back. The same stool is worth **250 extra points** for 12 seconds after it becomes collectible. This works on other nearby obstacles too. If you want to keep going, hold forward to climb a low obstacle or boost to get over it sooner.
- A second pickup within two seconds starts a streak. Mix in something different after three of a kind. The multiplier goes up to ×12 and affects points only. A golden kopi pulls nearby small food and paper items towards the durian for six seconds.
- A landmark goes into the finds rail while you keep rolling. C opens your collection. Drag a model or focus it and use arrow keys to rotate it. Bus tickets keep the service and destination you picked up. Try matching a Comfort blue taxi, taxi sign and street name sign for the **Flag down a cab** set.
- Find the four **Window shopping** buildings on the map under **Malls**. Look for Tang Plaza opposite ION, then head east past Wisma Atria to Ngee Ann City. Cavenagh, Jubilee and Helix bridges complete **River crossings**.
- Beat a timed challenge to save a ghost on this device. Race your own best time or hide your ghost in the pause menu.
- **On my durian** shows the actual things still attached to the fruit, including bus destinations and HDB blocks. Open it from Pause, Collection or your result. Drag or use the arrow keys to pose your haul, then choose **Make a postcard** and **Save PNG**. Everything stays on your device.
- Escape pauses. The menu includes controls, credits, restart, the guided replay and any earlier street save. The main roll, collection and personal bests save in the browser when storage is available. Trials, Port call and Plane spotting leave the main roll intact.
- Open `/?watch=mbs` to watch the same game steered by an input driver. Continue with **Island finale** or use `/?watch=full` for both stages. The replay starts muted, has speed and pause controls and leaves player saves untouched.

## Places to try

Select a picture to open the route or neighbourhood in [Durian Roll](https://durianroll.tk.sg/). Some pictures show a spot further along the route. On a guided roll, choose **Take over** to steer from there.

| [After dark](https://durianroll.tk.sg/?night=1) | [Race under the lights](https://durianroll.tk.sg/?trip=night-lap) | Anderson Bridge |
| --- | --- | --- |
| [![A durian leaving a wake in front of the lit SkyPark and ArtScience Museum](docs/images/after-dark.webp)](https://durianroll.tk.sg/?night=1) | [![The durian slipstreams a blue car under floodlights opposite the grandstand](docs/images/night-grid.webp)](https://durianroll.tk.sg/?trip=night-lap) | [![Two racers turning past the Fullerton Hotel](docs/images/night-hairpin.webp)](https://durianroll.tk.sg/?trip=night-lap) |
| Roll into the bay and look back at the reflections. | Tuck in behind one of the five cars to charge a boost. | Brake before the hairpin. Save your boost for the straight. |

These stills are from the game with location, timing and position captions from the short film. The race runs at night even if your main roll is in daylight.


| [Orchard Underground](tools/swarm/orchard-underground/README.md) | Take a train | Change lines |
| --- | --- | --- |
| [![A busy Orchard MRT platform with the train due for Somerset](docs/images/orchard-platform.webp)](https://durianroll.tk.sg/?trip=orchard-underground) | [![A durian inside a carriage with red and black window frames](docs/images/orchard-ride.webp)](https://durianroll.tk.sg/?trip=orchard-underground) | [![B4 link to the brown line, with a lift and escalator](docs/images/orchard-transfer.webp)](https://durianroll.tk.sg/?trip=orchard-underground) |
| Follow the yellow strip to a platform. | Stay on board for the return or get out and catch the next train. | Try the moving walkway. In Rush hour, race the departure. |

| [Jewel after landing](tools/swarm/jewel-interior/README.md) | Rain Vortex | Skytrain spotter |
| --- | --- | --- |
| [![Baggage claim with cases on two belts at Terminal 3](docs/images/jewel-arrivals.webp)](https://durianroll.tk.sg/?trip=jewel-interior) | [![Rain Vortex under the glass dome at Jewel](docs/images/jewel-vortex.webp)](https://durianroll.tk.sg/?trip=jewel-interior) | [![Skytrain passing behind the waterfall](docs/images/jewel-skytrain.webp)](https://durianroll.tk.sg/?trip=jewel-interior) |
| Luggage circles the carousels. Get one gold bag from each. | Leave the bridge and follow the orchids around the terrace. | Stop on the blue circle and turn towards the guideway. |

| [Singapore River Run](tools/swarm/river-run/README.md) | Wake rider | Giant return |
| --- | --- | --- |
| [![Bumboat and lettered shops at Robertson Quay](docs/images/robertson-quay.webp)](https://durianroll.tk.sg/?trip=river-run) | [![Chasing a bumboat across the Singapore River](docs/images/river-surf.webp)](https://durianroll.tk.sg/?trip=river-run) | [![Rolling upstream between the downtown towers with a boat on the shell](docs/images/river-giant.webp)](https://durianroll.tk.sg/?trip=river-run&return=giant) |
| The guide follows the promenade. You steer and set the pace. | Hold a wake for two seconds. Back off boost as you approach. | Collect the whole fleet and reach Robertson Quay. |


| Seng Poh Road | Moh Guan Terrace |
| --- | --- |
| [![Rolling out of the food centre between the stair bays of Blocks 58 and 71](docs/images/market-exit.webp)](https://durianroll.tk.sg/?watch=lunch) | [![Balcony bands curving round the corner at Block 78](docs/images/moh-guan.webp)](https://durianroll.tk.sg/?postal=162078) |
| Carry a full load between the two produce stalls. | Follow the curve of [Block 78](docs/tiong-bahru.md) into the courtyard. |
| **Tiong Bahru** | **Connaught Drive** |
| [![Street trees on Seng Poh Road](docs/images/seng-poh.webp)](https://durianroll.tk.sg/?walk=cats) | [![Wide crowns and ferns on the rain trees opposite the Padang](docs/images/rain-tree.webp)](https://durianroll.tk.sg/?at=1.2902363,103.8533493&heading=116.88&d=3.55) |
| Duck under a rain tree on the way out of the market. | Look for a small green plaque by the trunk. The map gives the tree’s registration number. |
| **Service 33 to Kent Ridge** | **Service 33 to Bedok** |
| [![Green bus at stop 10141](docs/images/route33-west.webp)](https://durianroll.tk.sg/?bus=33&stop=10141) | [![Green bus at stop 10149](docs/images/route33-east.webp)](https://durianroll.tk.sg/?bus=33&stop=10149) |
| Look for stop 10141 on Tiong Bahru Road. | Cross to stop 10149 outside Block 1. |
| **Siloso Beach** | **Across the lagoon** |
| [![Two ghost crabs on the sand beside a beach umbrella](docs/images/siloso-start.webp)](https://durianroll.tk.sg/?walk=siloso) | [![Rolling across the lagoon with a beach ball spinning in the wake](docs/images/siloso-swim.webp)](https://durianroll.tk.sg/?walk=siloso) |
| Watch the crabs scuttle sideways. | Follow the line of beach balls. Head for the sandcastle on the far bank. |

| MacRitchie Nature Trail | Sime Track |
| --- | --- |
| [![Long-tailed macaques among the trees on the trail](docs/images/macritchie.webp)](https://durianroll.tk.sg/?walk=macritchie) | [![A durian facing the steps at Jelutong Tower](docs/images/sime-track.webp)](https://durianroll.tk.sg/?at=1.3511832,103.8063863&heading=35.26&d=0.6) |
| Follow the fallen fruit to the macaques. | At Jelutong Tower the first three winged fruits fit at 60 cm. |
| **Orchard Road** | **Bishan–Ang Mo Kio Park** |
| [![The shopping crowd outside Paragon](docs/images/paragon.webp)](https://durianroll.tk.sg/?walk=orchard) | [![Two dogs and a small durian among flowering trees](docs/images/dogs.webp)](https://durianroll.tk.sg/?walk=dogs) |
| Grow to 6.24 m to pick up shoppers. | Find the corgi and the Singapore Special. |
| **Olympic Walk** | **ArtScience Museum** |
| [![Looking along the timber boardwalk towards the Helix Bridge](docs/images/bayfront-otters.webp)](https://durianroll.tk.sg/?walk=otters) | [![A wake trails the durian through the reflecting pool](docs/images/pond.webp)](https://durianroll.tk.sg/?at=1.2865917,103.8594863&heading=211.776&d=3.9) |
| Find all four otters on the boardwalk. | Roll through the lilies to see the glazing under the petals. |

| Shenton Way | Changi Airport |
| --- | --- |
| [![The durian on Shenton Way among downtown office towers](docs/images/shenton.webp)](https://durianroll.tk.sg/?watch=shenton) | [![Jewel and the airport control tower](docs/images/changi.webp)](https://durianroll.tk.sg/?at=1.3589009,103.9898913&heading=5.00&d=29) |
| [Follow the original street reference](docs/reference-ride.md) | Catch a passenger jet at 158 m, a wide-body at 267.2 m and a superjumbo at 319.2 m. Then head for the control tower and Jewel. |
| **Blk 18, Tiong Bahru** | **UIC Building, Shenton Way** |
| [![A Lush Green service 33 beside Blk 18, pole 10141 and shelter B03](docs/images/blk18.webp)](https://durianroll.tk.sg/?bus=33&stop=10141) | [![An electric service 107 pulling up at UIC Building](docs/images/uic.webp)](https://durianroll.tk.sg/?bus=107&stop=03129) |
| Watch the doors as the 33 pulls in. | Look out for the 107 at stop 03129. |
| **Over Keppel Harbour** | **Sentosa Line** |
| [![Crossing the harbour with a fast ferry directly below](docs/images/faber.webp)](https://durianroll.tk.sg/?cable=faber) | [![Gondolas among the trees on the way to Siloso](docs/images/siloso.webp)](https://durianroll.tk.sg/?cable=sentosa) |
| Ride the cable from Faber Peak and ring 39 bells. | Try all 21 bells on the way to Siloso. |
| **Koon Seng Road** | **Joo Chiat Road** |
| [![The pastel terraces on both sides of Koon Seng Road have their own colours](docs/images/koon-seng.webp)](https://durianroll.tk.sg/?row=Koon+Seng+Road) | [![A row of kueh in the shade of a five-foot way](docs/images/kueh.webp)](https://durianroll.tk.sg/?play=kueh) |
| Turn around to see the second row of houses. | Bring four kinds of kueh back to the box. |
| **Tampines Street 61** | **Inside the void deck** |
| [![A durian facing the number plate at Block 619A](docs/images/tampines.webp)](https://durianroll.tk.sg/?postal=521619) | [![A cat beside the lift and letterboxes as the loaded durian rolls past](docs/images/void-deck.webp)](https://durianroll.tk.sg/?watch=deck) |
| Look for the block number and the postal code above the opening. | Hold Shift and W to reach the far side. Look back with Q or E. |
| **Orchard Road** | **Victoria Street** |
| [![Tube bridge linking Orchard Gateway and the Emerald side of the street](docs/images/gateway.webp)](https://durianroll.tk.sg/?road=Orchard+Gateway+Bridge) | [![A van crossing in front of the Bugis+ façade](docs/images/bugis.webp)](https://durianroll.tk.sg/?watch=bugis) |
| Look up at the glass tube above the bus lane. | Follow the van past Bugis+ and under the link. |
| **Ngee Ann City** | **Marina Bay Residences** |
| [![The two towers and the entrance of Ngee Ann City](docs/images/ngee-ann.webp)](https://durianroll.tk.sg/?mall=Ngee+Ann+City) | [![Covered driveway under Marina Bay Residences](docs/images/driveway.webp)](https://durianroll.tk.sg/?at=1.2795548,103.8550511&heading=50.00&d=1.27) |
| Face the twin towers from across Orchard Road. | A small durian fits through the driveway. Come back when you are big enough for the entire tower. |
| **Pan-Island Expressway** | **Marina Bay** |
| [![A green bus approaching the arch at Bedok Town Park](docs/images/bedok-arch.webp)](https://durianroll.tk.sg/?road=Bedok+arch&cruise=1) | [![The Helix Bridge and the three towers of Marina Bay Sands](docs/images/helix.webp)](https://durianroll.tk.sg/?road=Helix) |
| Ride beneath the red arches at Bedok Town Park. | Follow the waterfront from NS Square towards the Helix. |
| **Eco-Link@BKE** | **The forest over the BKE** |
| [![Durian in the Woodlands lanes approaching the wildlife bridge](docs/images/eco-link.webp)](https://durianroll.tk.sg/?road=Eco+Link&cruise=1) | [![Planted hourglass bridge from above](docs/images/eco-air.webp)](https://durianroll.tk.sg/?at=1.3561101,103.7839531&heading=341.27&d=21) |
| Cruise north towards Woodlands. | Tilt down to see the canopy. Find all three spans in **Wildlife crossings**. |
| **Holiday snaps** | **A shower at Merlion Park** |
| [![Souvenir trail at Merlion Park](docs/images/holiday-snaps.webp)](https://durianroll.tk.sg/?walk=merlion) | [![Rolling into the spray from the Merlion](docs/images/merlion-park.webp)](https://durianroll.tk.sg/?at=1.2865826,103.8547133&heading=338.801&d=2.85) |
| Take the camera along the river. | Roll into the falling jet. The stream breaks on the fruit and starts again as you leave. |
| **Floating in the bay** | **A ride with the otters** |
| [![Waterline showing the lower spikes under the surface](docs/images/underwater.webp)](https://durianroll.tk.sg/?at=1.2867373,103.8596777&heading=0&d=2.2) | [![Otters and other finds riding the durian towards the Helix](docs/images/floating.webp)](https://durianroll.tk.sg/?walk=otters) |
| Wait for the ripples to spread out. Try a slow turn, then boost. | Swim past the jetty and head for the Helix. |
| **Ferry chase** | **Pasir Panjang** |
| [![Spray coming off the durian as a fast ferry draws alongside](docs/images/ferry.webp)](https://durianroll.tk.sg/?watch=ferry) | [![A container terminal and green quay cranes along the waterfront](docs/images/port.webp)](https://durianroll.tk.sg/?port=1) |
| Turn hard in the strait to throw spray outside the bend. | In **Port call**, follow the gold marker. If no new type fits yet, it points to cargo that will help you grow. |
| **Garden Path** | **A dip under the wheel** |
| [![Flyer passenger cabins turning overhead in the garden](docs/images/flyer-arcade.webp)](https://durianroll.tk.sg/?at=1.2888526,103.8630715&heading=0&d=2.4) | [![Rolling through the garden pond](docs/images/flyer-garden.webp)](https://durianroll.tk.sg/?at=1.2888526,103.8630715&heading=0&d=2.4) |
| The gate admits a durian up to 5.21 m. Any growth above that waits until you emerge. | Too large to leave? Roll onto the marked lift near the pond and ride up to the roof. |
| **Marina Bay** | **Singapore Strait** |
| [![Marina Bay Sands and its SkyPark riding on the durian](docs/images/bay.webp)](https://durianroll.tk.sg/?watch=mbs) | [![The durian carrying the skyline on the way to the outer islands](docs/images/islands.webp)](https://durianroll.tk.sg/?watch=full) |
| A 1.36 km durian can pick up the hotel. Smaller ones can still pass between the towers. | Roll over each marker at the size shown. The gold compass leads to an eligible island. |

These pictures come from local game renders. Camera angle, traffic and the timing of pickups vary in play. The interactive game adds the map, menus, touch controls and turn-by-turn prompts. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and [other sources](public/DATA_LICENSES.md).

## Build and checks

[Independent tasks and branch instructions](docs/parallel-tasks.md) cover new art, transit data and route testing.

[Opening the game](docs/architecture.md#opening-the-game) explains how the worker loads the city, how the three largest map downloads are packed and how to benchmark them.

Run `npm run test-pile` to check attachment transforms, the packed GPU data, recycling and transparent material fallback.

The game uses TypeScript, Vite and Three.js. See [how the simulation and renderer fit together](docs/architecture.md) before changing collision, map data or the collection. Run `npm test` and `npm run build` before sharing changes.

| Command | Coverage |
| --- | --- |
| `npm test` | Market pickups, size rules, three timed challenges, moving crowds, service directions, MBS and island completion at several presentation rates |
| `npm run test-ramp -- 10000` | Seeded approaches in both modes at mixed frame rates with reversals, boosts, charges and double pickup attempts. Replay a run with `npm run test-ramp -- 1 1942 --trace`. |
| `npm run test-cable` | Check 20,972 positions against the ridge and surrounding buildings, collect the cabins and complete both lines at five update rates |
| `npm run test-drinks` | Check 1,728 landing positions between the bolted seats, a deliberate miss and 20 mid-air catches across five simulation rates |
| `npm run test-shunt` | Hit loose furniture from 16 directions, verify kerb, aisle and ramp clearances, reload during the first skid and double back for the stool |
| `npm run test-breakfast-lane` | Push a small durian at the taped breakfast row from every side with and without a boost, take the stool stack at exactly 2 m, then save and resume |
| `npm run test-counter` | Check both bounces in the rendered fruit positions as the player stands still |
| `npm run test-delivery` | 200 street exits, crate impact, fruit in flight, size checks and restoration mid-bounce |
| `npm run stress` | 512 varied starts, turns around tables, boosted movement and 20,000 repeated pickup checks |
| `npm run test-cbd`, `npm run test-civic`, `npm run test-rail` | Model bounds, walls, street access, gate sizes and continued play after collection |
| `npm run test-flats` | Check the sightlines, glazed corners and the gap under the awnings along Seng Poh Road |
| `npm run test-tiong` | Match three conserved blocks to their addresses and check the covered way through Block 78 |
| `npm run test-menus` | Check all 83 stall signs against 1,024 combinations of camera cutaways |
| `npm run paint-menus` | Optional artwork rebuild. Install Noto Sans CJK before regenerating the shared WebP. The game ships with a finished copy |
| `npm run test-rain-trees` | Test 14 registered trees, plaques, nest ferns, street models and size thresholds |
| `npm run test-strand` | Check all 180 beach finds, their placement and their pickup sizes |
| `npm run test-crab` | Check ghost crab movement on the beach and aboard the durian |
| `npm run test-floats` | Test the 21 floating toys, ripples, rebound and removal on pickup |
| `npm run test-market` | Check 3,456 landscape and portrait camera angles in the market and on the ramp. Check the stall counts and clearances. |
| `npm run test-skyline` | Match roofs and building uses, exchange buildings at different distances and check removal, frustum culling and re-entry |
| `npm run test-park-canopy` | Compare five tree silhouettes, attachments, trunk clearance, saved finds and the three levels of detail |
| `npm run test-parks` | Check every park link, arrival and the first two seconds of rolling against the real tiles |
| `npm run test-crumbs` | Walk every regional pickup pack, check road clearances, HDB arrivals, radar markers and eight sample rolls |
| `npm run test-district-roads` | Check mapped roads at town scale and clear gaps under the rolling trail. See [skyline notes](docs/skyline.md) |
| `npm run test-walks` | Roll all twelve neighbourhood walks with four timings each. Verify real pickups, marker direction, unique coats and the bonus |
| `npm run test-forest` | Check MacRitchie windfalls, macaque movement, butterflies, boardwalks, water and all seven forest tiles. Add `-- --roll` to steer both sizes through all 744 trail sections. |
| `npm run test-habitats` | Check every walking path and its population, dog and walker pairs, colour continuity, bird flight, tile unload and reload |
| `npm run test-riders` | Try each pedestrian just below and at the size threshold, including bus boarding, alighting and a return to the same platform |
| `npm run test-load` | Follow the face, stem and attached models through full rolls and check their vertices against the floor and travelator |
| `npm run test-feel` | Turn back for the first stool, see the hint and earn the bonus at five simulation rates. Check roof limits, the ramp, the stall-side path and the loaded durian’s movement. |
| `npm run test-mechanics`, `npm run test-combo`, `npm run test-ghost` | Collision and size boundaries, completion in each mode, inventory migration, streak scoring and trial replay |
| `npm run test-bay` | Check the Merlion jet and its 34.4 m gate, Singapore Flyer floors, garden entrance, growth and escape by lift |
| `npm run test-beaches` | Verify 36,425 shore triangles, wet and dry edges and street-to-island transitions. |
| `npm run test-buoyancy` | Compare entry, rebound, braking and shore exit at 20, 30, 60 and 120 Hz with and without drawing frames. Match the translucent surface against 58,695 shoreline samples. |
| `npm run test-shore` | Test both quay edges, the wooden promenade, bridge decks and 16 overhead spans. |
| `npm run test-water` | Compare indexed water contact against 3,316 polygon samples. Roll through all three ArtScience Museum ponds both ways. Check bridges, removed islands, sound, turns, ripple lifetime and pause |
| `npm run test-harbour` | Check 7,078 port objects, hull clearances and motion. Steer through Port call at 20, 30 and 60 Hz |
| `npm run test-airport` | Aircraft dimensions, altitude gates, landings, jet souvenirs and the hunt through Jewel at 20, 30 and 60 Hz |
| `npm run test-ecolinks` | Check both directions at Mandai and Bidadari, six stops and saved BKE collections |
| `npm run test-greenery` | Test 115,947 tree positions against road widths and traffic, check the six forest banks and collect trees |
| `npm run test-junctions` | Lane clearance, light phases, approach directions, countdown strokes, removal, map searches and delayed data |
| `npm run test-streets`, `npm run test-shops`, `npm run test-corners` | Signals, footbridges, ERP frames, direction signs, storefronts and traffic separation |
| `npm run test-passages` | Covered road limits, detours around a central pier, 14 additional drives, banked growth, viewpoint and camera clearance |
| `npm run test-malls` | Retail walls, plaza, floor heights, collection, jump points and near and distant models |
| `npm run test-lap-route`, `npm run test-lap-race` | Check the 19 turns, sector times, overtaking, contact, finish and local best lap |
| `npm run test-lap-city`, `npm run test-lap-road`, `npm run test-lap-paddock` | Check the race geometry, visibility, lamps and starting grid |
| `npm run test-bay-lights`, `npm run test-night-memory`, `npm run test-lap-weekend` | Check the everyday night scene, its memory budget and the pit straight |
| `npm run test-trip-rescue`, `npm run test-trip-quota` | Check all the loading screens, network recovery and trips under storage pressure |
| `npm run check-release` | Build and check the market, all 16 trips, the map worker and the public links locally. See [Cloudflare releases](docs/cloudflare.md) for publication and live verification |
| `npm run test-gallery` | Decode the playable pictures in this guide and the Shenton Way notes. Resolve the links against the game’s routes, tiles, bus services and landmarks. |
| `npm run test-links` | Check the Cloudflare destination, share preview, PDF, home screen icons and launch shortcuts. Use `node tools/check-links.mjs dist` after a build to check cache rules and filenames too |
| `npm run test-bundle` | After `npm run build`, boot the actual game and all sixteen day trips with local files and the software renderer. Check which hashed modules load, controls, pause and save-slot return |
| `npm run test-trips` | Check the stamp book filters, all sixteen source launches, room or road inputs, pause, exit and save isolation |
| `npm run test-skyville`, `npm run test-tekka`, `npm run test-supertrees` | Door contacts across floors, deliveries and shutter timing, paths above and below the deck |
| `npm run test-container-port`, `npm run test-seletar`, `npm run test-junction-rally` | Crane and tug circuits, flypasts and repeat passes, signed expressway ramps and recovery choices |
| `npm run test-kopi-lab`, `npm run test-soundwalk`, `npm run test-trick-lines` | Iced and hot orders, sealed cups and resuming, audio and visual routes, kerb jumps and landings |
| `/?perf` in the browser | Show frame rate, slow frames, draw calls and shader counts on the device you are holding. Tap the panel to copy the readings for a bug report |
| `npm run cost-check -- 'watch=full&flags=0' 'watch=full&flags=1' 30` | Put a render change behind one switch and load the built game four times: off, on, on, off. Prints mean, 95th percentile and worst frame gaps, the added time per frame and how far two runs of the same side differ. Trust a difference only when it is larger than that spread, and only on a machine with a GPU. This and the next two commands need `agent-browser` and a fresh `npm run build` |
| `npm run test-shaders` | Watch the first 45 seconds of the guided roll and fail when it links more shader programs than [the recorded budget](tools/shader-budget.json). New content should reuse a material. Run `npm run test-shaders -- --record` to accept a higher count and give the reason in the commit |
| `npm run look-review -- --before ../old/dist --out /tmp/look` | Capture [six fixed player views](tools/look-views.json) from an older build and this one as shuffled left and right frames. A reviewer who has not seen `key.json` picks the better frame of each pair. Add `--held` at the end for four views nobody tuned on |
| `npm run profile-roll -- /tmp/durian-roll-pacing full 20` | Capture a guided full roll with per-frame CPU work, deterministic checkpoints, twelve Lite images and counts of work left on first exposure |
| `npm run test-orchard` | Ride and miss trains in both directions, transfer, take lifts and check doorway, escalator and camera clearance |
| `npm run test-jewel` | Steer from baggage claim to the waterfall and back out, with normal and oversized cargo, at 12, 30 and 60 Hz |
| `npm run test-river`, `npm run test-river-art` | Deliver four parcels, ride a wake, pick up eight boats and verify the scene budget and cleanup |
| `npm run test-rows` | Check the facade meshes, playable gaps, columns, blocked walls and stops along the five-foot ways |
| `npm run test-tea` | Roll down each of 75 kueh trails at two speeds, turn back for the box on Joo Chiat Road and check scores at three frame rates |
| `npm run paint-rows` | Regenerate the painted shophouse panels and signs. See [font requirements](public/map/ROWS.txt) |
| `npm run test-courts` | Check 951 hoops, 269 goals, rebound directions, scores, saves and all three outing starts at five update rates |
| `npm run test-grounds -- --all` | Check estate tiles, geometry, labels, court directions, pickup sizes, slides and nets |
| `npm run test-visibility` | Test prop and ground rendering during turns, resizing, off-screen motion and repeated instance buffer growth |
| `npm run test-estates`, `npm run test-estates -- --all` | Window atlas, address panels, camera cutouts and triangle counts on a sample or the full set of block and car park outlines |
| `npm run test-housing` | All 10,239 block lookups, arrivals, wall bearings, pickup sizes and exceptional height estimates |
| `npm run audit-decks`, `npm run test-decks` | Entrance clearance, columns, fixtures, lifts, size limits and sample rolls. Use `npm run test-decks -- --all` to steer through every open block. |
| `npm run test-location`, `npm run test-heritage` | Coordinate links and arrival clearance, boundaries, trees and monuments |
| `npm run badges` | Render transparent thumbnails from every gallery mesh including the harbour. Run this after changing a model or adding a collectible, then run `npm run test-collection` to check that the icon and name still match |
| `npm run test-turns` | Sweep all 3,350 street bus paths for abrupt changes, test body scale, new arrivals at a stationary camera and the service 400 turn |
| `npm run test-lanes` | Through-lane queues, vehicle clearances and 150 seconds of traffic at each of eight junction and bus stop viewpoints |
| `npm run test-order-slip` | Auntie Gao’s Countdown chit: lines that follow the roll’s own pickups, the near-miss hint, and the tally in new and older saves |
| `npm run test-buses` | Service and destination pairs, correct-side boarding, stop dwell, departure and yielding at every animated stop |
| `npm run test-ui` | Keyboard and touch input, two complete rolls via simulated pointer events, including one following only player-visible cues, map, collection, replay, retry, graphics restoration and save isolation via LinkeDOM |
| `npm run test-audio` | Husk speed and pitch, landing sounds, ambient crossfades, event timing, mute, recovery from a missing loop using a test audio context. Stall sounds on the street clock, the food court loop, koel calls, the green man's tick and one door warning per train stop. The tune in its four arrangements, changes on a two-bar phrase, the music switch, pause and a slow frame |
| `npm run test-travel` | All 486 walking arrivals, food directory, transit jumps, first pickups on Sime Track and map cache eviction |
| `npm run test-motorways` | Drive 20 through routes, 210 turns and 143 additional crossings, check clearances, block and release a lane and verify bus assignments |
| `npm run test-motorways -- --traffic` | Drive exits and arterial crossings with moving cars, buses and collisions enabled |
| `npm run test-expressways` | Check 4,434 route links, all ten alignments in both directions, exit targets, shared endpoints and street taps |
| `npm run test-worker` | Built worker, all map chunks and survey payloads, plain and gzip data, duplicate requests, HTTP failures and retries. Run after building |
| `npm run test-render`, `npm run test-angles`, `npm run test-collection` | Viewpoints, collectible previews and camera clearance at all 13 featured bridges in landscape and portrait. Add `-- /path/to/output` to retain PNGs |
| `npm run test-map` | Scene construction, skyline orientations, finite geometry bounds, level-of-detail transitions and minimap invalidation, incremental aerial layers compared with a full rebuild |
| `npm run audit-roads` | 8,127,540 samples across 206,328 polylines. Check centre and lane offsets, both endpoints and the contact position at a door for a 60 cm durian |
| `npm run audit-verges`, `npm run audit-surfaces` | Generated roadside props and local paths checked against road, coast, water and building data. The surface check uses Python dependencies listed below |

Run `node --import tsx ui-test.ts freeRoll /tmp/maps` to retain minimap snapshots along the input test route. It simulates the thumbstick and camera at uneven intervals, pauses, resumes and verifies that winning retains the collection and clears the free roll. It never sets the player's position or size.

For touch layout changes, build first, then run `node tools/check-touch.mjs`. This optional check starts a local preview and measures the controls at 12 viewport sizes in Chromium. Set `PLAYWRIGHT` to a local Playwright module and `CHROME` to an installed Chromium executable if needed. Pass an output directory to save screenshots of the narrow layouts.

Tests substitute disk access, a software renderer or a DOM without page layout where needed. They cannot measure a device’s browser frame rate. The centreline audit excludes vehicles, props, bridges, grade separation and access restrictions. The surface checks exclude individually placed market props and surveyed fixtures.

`npm run capture -- --out /tmp/roll --hud --frames 0,3,15,21,45,78,133,136,139` saves sample frames with the portable renderer. With FFmpeg available, `--video --step 2` records at 30 fps. Add `--full` for the island stage. The capture writes a simplified scoreboard, a raw 48 kHz mono track of pickup effects, timing data for environmental effects and a route and pickup log. Use `--measure --frames none --end 150` for CPU update timings without rasterisation.

To capture a road, try `npm run capture -- --road KPE --hud --step 2 --frames 0,3,7,12 --out /tmp/kpe`. Use `--metres` for a distance from the start of the chosen carriageway. A quoted name such as `--road "PIE Exit 12"` selects the approach to that junction. Add `--take-exit` to follow the turn. Named crossings and directions such as `--road "Benjamin Sheares Bridge"` and `--road "PIE Changi"` also work.

For the BKE underpass try `npm run capture -- --road "Eco Link" --clock 1 --metres 819 --hud --step 2 --frames 0,2,4,5,7,9,11 --out /tmp/bke`. The clock sets the starting time for traffic in seconds. The camera uses the same pitch as the location button in the game.

## World and limitations

[Mapped beaches](public/map/BEACHES.txt) line 30.6 km of coast. The sea washes across the sand and a 14 m shallow strip. Foam, depth and shells are illustrations. The separate 350 KiB pack stays off the market’s initial download and fades out for the island overview.

**Water** uses the same map for contact and the translucent surface. A spherical cap gives the displaced volume. Speed, waves and new cargo change how deeply the durian sits. Its vertical motion stays independent of the camera and building collisions. Water drag eases at larger scales so island hopping stays responsive. Street-level ponds and individual walkway edges disappear with their scenery.

The WebGL renderer draws wind streaks on the existing sea and reservoir surfaces. A 32 by 32 grid around the player carries the bow wave and lets the shore show through. A small depth adjustment and a colour gradient keep the lower spikes and their cargo visible through that grid. The software renderer uses the same waves and contact tests with simpler per-triangle shading. There is no underwater map or live tide feed.

The game adapts the MIT geometry and collision work in [Fly Around SG](https://github.com/garfield-oo7/fly-around-sg/tree/c8254746c3e579b1c9bb9a5f6f60780d47d1383d). The data pipeline combines 3,621 source tiles of 512 m into 279 streaming chunks of 2,048 m. The skyline index contains 129,861 building records, using OpenStreetMap footprints and tags, matched HDB records and estimated heights from Google Open Buildings 2.5D Temporal. Selected URA, SingaRide and OSM layers supply facade, roof and shophouse detail. The market, conserved flats, 19 original landmarks, 16 civic sites, four Changi terminals and 46 downtown sites use custom geometry. The Skytrain, elevated MRT, aircraft and street vehicles run on simulated schedules. The four terminals use mapped footprints. Terminal 5 is shown under construction. The market footprint and courtyard follow [OpenStreetMap relation 21297472](https://www.openstreetmap.org/relation/21297472). The cutaway has 83 cooked-food stalls upstairs and 259 market stalls below, matching [NEA’s stall counts](https://data.gov.sg/datasets/d_68a42f09f350881996d83f9cd73ab02f/view). Ten food stalls face the playable aisle. The layout, menus, prices, furniture, bridge across the light well and exit ramp are artistic interpretations. Other hawker centres have mapped outdoor arrivals.

Coordinates are metres east and south of 1.285° N, 103.856° E. Mapped footprints, recorded or estimated heights and artist corrections inform the buildings. Broad views use simplified rectangles and GEDTM30 relief. Local streets stay level. The expressway renderer uses estimated vertical profiles based on bridge layers and tunnel tags. The LTA street layer adds kerbs, markings, footpaths, signs, crossings and furniture. Bus service numbers and terminals are snapshot data. Vehicles and pedestrians follow local paths. Arrival times, stops along those paths, vehicle types and boarding animations are simulated. The game is unsuitable for navigation or survey work.

At Tiong Bahru Market, ten bilingual panels face the playable aisle. Twelve more [illustrated stall signs](src/swarm/hawker-signs/README.md) face the outer wings. The dishes, prices and stall assignments are for the game. [The neighbouring walk-ups](docs/tiong-bahru.md) use HDB and URA records. The awnings and shop details are illustrations.

The [NParks heritage tree list](public/map/NEIGHBOURHOODS.txt) locates the registered trees. The shapes of the rain trees, ferns and plaques are original illustrations. The beach toys and ghost crabs at Siloso and East Coast Park are placed for play.

The [Merlion sculpture](public/map/MARINA.txt) is a 74 kB optional near view. A second model covers slow loads, distant views and the rolling pile. The cub, walkers, birds, flower boxes, shade trees and souvenirs at Merlion Park are an interpretation of the site. The deck follows the waterline in the game.

The [walkway index](public/map/MARINA.txt) restores pedestrian surfaces on 505 segments. The game keeps the 16 six-metre streets used by vehicles separate from the 477 pedestrian ways of the same width. Swim beneath Cavenagh, Jubilee and Helix bridges to see the wake under the decks.

The [park canopy](public/map/PARK-CANOPY.txt) adds 32,010 collectible trees and 17,697 patches of grass and flowers. Tree positions and heights are estimated, and species are illustrative. Try the dog walk in Bishan for the yellow flame and pink trumpet tree. Look for coconut palms and casuarinas on the coast.

The [park directory](public/map/PARKS.txt) uses NParks paths and park boundaries with permanent URA park parcels. The HUD identifies 77 named parks and reserves from these sources. You can launch a roll in 73. A more specific forest path such as Venus Loop takes priority over a park name.

The [shophouse survey](public/map/ROWS.txt) compares the city with URA’s 2025 conserved buildings, conservation areas and land use, with additional height estimates from SingaRide. The game draws 7,175 buildings in these styles. Of those, 4,538 overlap the conservation outlines. We recessed the ground floor of 2,922 buildings on 199 streets for playable five-foot ways. This is an interpretation. Colours, signs, columns and entrances can differ from the actual street. The named businesses use a separate shopfront survey.

The [HDB directory](public/map/HDB.txt) connects 10,239 blocks on 604 streets to game buildings. It uses HDB Existing Building, HDB Property Information and OpenStreetMap addresses. The storey counts inform window rows and 112 height corrections. The illustrated number plates face useful viewing spots, which can differ from the actual entrances.

Compare `/?postal=460090` in Bedok with `/?postal=141078` on Dawson Road. Early slab blocks have open corridors, louvres and drying poles. Newer towers have taller windows, panels and projecting fins. The drawings take cues from the completion year and Fly Around SG’s building types. The paint, rooftop equipment and details outside individual flats are illustrative. The walls, laundry and deck share one mesh and a window atlas. The sign and large block number share a second draw.

In 3,272 of those footprints a small durian can roll through an illustrated void deck. The game generates the floor plans, lifts, tables and residents. A clearance test keeps 12 additional candidates closed where street fixtures would block the approach. The address search still includes them.

The [estate layer](public/map/GROUNDS.txt) adds 5,522 outdoor play, sports and fitness surfaces, 2,054 HDB car park codes and 129,476 trees near homes. Try rolling a 60 cm durian up the steps of a slide. At 70 cm you can also roll under a badminton net. Cars keep their paint colours as you approach. A collected sign keeps its car park code. The gallery includes 17 new finds for the park, court and playground.

The [neighbourhood map](public/map/HABITATS.txt) gives walkers and animals 131,200 short routes, including plaza crossings. Around Orchard Road you’ll see shoppers passing the malls. Look for dogs with their walkers on footpaths, pigeons and mynas by food centres, cats and junglefowl around the estates, and otters along the water. Smaller durians can startle the birds into flight. The map includes 257 km of additional park paths. People, pets and wildlife are simulated. Only nearby pavement cells create characters.

[Crowd sizes](public/map/CROWDS.txt) follow LTA ridership and NEA stall counts. Raffles Place, Orchard Road, interchanges and food centres are packed. Back streets and parks are quiet. Switch to night and the CBD thins out while the heartland interchanges fill up. People in a crowd share the growth of the walkers they replace, so a busy street is worth the same as before in Countdown and the time trials.

The [pavement pickups](public/map/CRUMBS.txt) sit on walking routes. Look for five stones and chapteh near flats, drinks and waffles at food stops, and transit cards on the way to the MRT. The game builds small groups from 1,001,167 locations on demand. They fit between the bigger targets on the radar, and stop loading when you grow past 36 metres.

The [reserve trails](public/map/FOREST.txt) add 26.13 km of footpaths and boardwalks, 63 signs, eight huts and 6,628 tree locations across MacRitchie, Windsor and Bukit Timah. At the Prunus fork, follow the seeds to the macaques, or head out on the boardwalk and roll off into the water. Search for **Jelutong Tower** on the map. Jump to Sime Track, follow the fallen keruing fruit under the spiral staircase and return when you reach 86.8 m. The tower uses the mapped NParks location and seven levels. Its dimensions, the paths and the shoreline are approximate.

The [roof survey](public/map/SKYLINE.txt) matches 15,727 footprints to roof or building-use details from OpenStreetMap and the URA Master Plan 2025 Building layer. Roof colours, terrain and small fixtures are approximations.

The [ground-floor plans](public/map/PASSAGES.txt) cover road links, shelters and driveways, including ten custom CBD towers. A road ending at a wall stays blocked there. In a passage the durian can hit either wall or a pier. Growth in excess of the clearance is stored until it rolls out. Basement access roads are represented at street level.

The [shopping directory](public/map/MALLS.txt) has 30 places. ION uses four outlines for the street level, upper floors, canopy and tower. The other 29 sites add 64 upper sections. Signage and window designs are illustrations. Building spans set the collection sizes.

Choose **Map → Roads** to find the AYE, BKE, CTE, ECP, KJE, KPE, MCE, PIE, SLE and TPE. Search by code, direction, exit number, crossing or street name. Try `PIE Changi`, `CTE Exit 2 Seletar`, `Kampong Java Tunnel`, `Airport Blvd`, `Nicoll Hwy` or `Bt Timah Rd`. Each road has a suggested starting point. Pan and tap the alignment to choose a different point. Green signs give the route code. Gold lines mark surface roads and bridges, dashed lines follow tunnels. A selected road turns green. A selected exit uses coral for the branch. Zoom in to select slip roads.

![Map of Singapore with all ten expressways](docs/images/expressways.webp)

| PIE towards Tuas with Exit 12 selected | KPE tunnel towards the MCE |
| --- | --- |
| [![PIE at Aljunied](docs/images/aljunied.webp)](https://durianroll.tk.sg/?road=PIE+Exit+12+Tuas&cruise=1&exit=1) | [![KPE tunnel](docs/images/kpe.webp)](https://durianroll.tk.sg/?road=KPE&cruise=1) |

Ordinary road centre lines come from OpenStreetMap via Fly Around SG. LTA DataMall and SingaRide add street-level detail where available. The [expressway layer](public/map/EXPRESSWAYS.txt) uses the 26 December 2026 BBBike extract. Ten expressways total 321.88 km across both directions, including 40.32 km tagged as bridges and 29.99 km of tunnels. Counting each carriageway separately gives a two-way corridor twice its end-to-end length. There are 210 mapped exit choices, 207 with a number. Each choice follows one traced branch or join. The map also traces 304 named major roads and offers 3,917 surface street names.

The through roads have separate levels for flyovers, surface crossings and tunnels. At their shared endpoints Cruise follows the AYE–MCE–KPE and CTE–SLE corridors in either direction. The overhead signs use mapped exit numbers and destinations. Their positions, artwork, flowers, lights and signal arrows are illustrative. Cruise defaults to the through road. On the CTE towards Seletar, look for 7A after Exit 2. For Bukit Timah Road, use Exit 6 in the other direction. Search covers 42 named expressway bridges, tunnels and flyovers plus the KPE and MCE tunnels. Saved viewpoints remember the carriageway so a link into a tunnel reopens below the surface.

Beyond the expressways, Cruise follows 143 directed bridge, viaduct and underpass sections on 73 main roads. Try West Coast Highway, Bartley Viaduct, Merdeka Bridge, Lower Delta Flyover or Fort Canning Tunnel. Each search result shows the direction and length. These sections cover 63.41 km including approaches. The rest of the surface streets use manual steering.

| West Coast Highway heading east | ECP approaching the city |
| --- | --- |
| [![Flower planters on the viaduct above the West Coast Highway junctions](docs/images/coast.webp)](https://durianroll.tk.sg/?road=West+Coast+Hwy+East&cruise=1) | [![The durian approaching a free ERP gantry near the city](docs/images/erp.webp)](https://durianroll.tk.sg/?road=ERP+ECP&cruise=1) |

The game includes 531 [overhead crossings](public/map/FOOTBRIDGES.txt). The SingaRide survey contributes 155. Another 373 foot and cycle crossings and three wildlife bridges use OpenStreetMap. This second layer includes 70 decks across eight expressways. Search **Roads** for 13 named viewpoints including Alexandra Arch, J-Walk, both Bukit Timah truss bridges and the Orchard Gateway link. Approach at street level and grow to collect them. Clearance, support positions and appearance are estimates.

Try **Eco Link** for a drive beneath the hourglass bridge between Bukit Timah Nature Reserve and the Central Catchment Nature Reserve. Collect that span at 300 m, the Bidadari link at 354.8 m and the Mandai Wildlife Bridge at 560 m. The [wildlife crossing notes](public/map/ECOLINKS.txt) explain the different lengths and the reconnected streets. A [roadside tree layer](public/map/VERGES.txt) adds forest, palms and broadleaf crowns along the ten expressways, Mandai Lake Road and Bidadari Park Drive. Individual tree positions and species are estimates.

Search **ERP** for 34 places to approach the 60 physical frames from [LTA DataMall](public/map/CREDITS.txt). A small durian can roll under the beam for free. Watch the posts. Come back at the size shown in the directory to collect the whole gantry. The game uses fixed frame positions and has no live pricing.

Through traffic uses the posted limits where available, with fallbacks of 80 km/h on the mainline and 50 km/h on a ramp. Bus numbers come from 1,503 directed sections of mapped bus routes matched to 264 services in the local transit snapshot. The schedule, lane choices and ride heights are simulated. To watch the tunnel approach, try `?road=KPE`. For the Benjamin Sheares Bridge, try `?road=ECP`.

[![Citybound ECP passing the Singapore Flyer on Benjamin Sheares Bridge](docs/images/sheares.webp)](https://durianroll.tk.sg/?road=Benjamin+Sheares+Bridge&cruise=1)

A [reproducible route audit](tools/swarm/bus-check/README.md) compared the game with an LTA DataMall archive for 129 stops around Tiong Bahru, Orchard and Marina Bay. All 1,465 stop and service listings and 1,258 selectable destinations matched. Nine stops in the sample have directory entries only. These results cover the sampled stops and the archived route data.

The [bus stop directory](public/map/TRANSPORT.txt) lists 5,208 stops. There are 23,005 animated stop and service choices at 4,722 of them. Look out for the blue stop code, destination LEDs, sliding exit doors and a passenger alighting as another boards. The local fleet includes single-deck, double-deck and electric models. The [LTA pole data](https://data.gov.sg/datasets/d_3f172c6feb3f4f92a2f47d93eed2908a/view) supplied 3,994 B-numbers. We infer the shelter size from the space beside the road. Try `?bus=199&stop=27199` under the works at NTU or `?bus=80&stop=05241` beside the five-foot way on Kreta Ayer Road. Service times, models and passenger movement are simulated.

[Bus turns](public/map/BUS_TURNS.txt) use local sections of OpenStreetMap route relations. The matcher found a candidate for 22,921 of the 23,005 stop and service combinations. Vehicles keep their real dimensions through junctions. Watch a bus leave a bay, swing around a corner and merge. The street simulator shows local trips, with a short dissolve at the ends of open routes.

On 159 wide one-way sections cars use [340 paths inferred from lane markings](public/map/TRANSPORT.txt). They queue at red lights and give way to crossing traffic near the player. Yellow lines and zigzags use [kerb offsets](public/map/streets/README.txt) for 12,115 strokes with clear evidence of the road side. Verify those offsets with `python public/map/build_yellow.py --check` using the Python dependencies below.

Look for the green man counting down or the striped amber beacons at a zebra crossing. Roll up a red light and the waiting cars can go. The [extra LTA layer](public/map/JUNCTIONS.txt) adds 11,531 collectible poles and 6,446 signs from four data.gov.sg datasets. Street names inferred from the road network are marked **Estimated label** in the map. Search the printed abbreviation or the full street name. The green and brown boards have curved ends, a pair of supports for the widest names and turn arrows that keep the same direction on both sides. The name stays on the sign as it rolls with you.

[![Sennett Ave street name and a fruit van](docs/images/sennett.webp)](https://durianroll.tk.sg/?sign=Sennett+Ave)

The [additional streets](public/map/RIDE.txt) use Rajiv Cheriyan’s [SingaRide map](https://singaride.com/map-data/). They include 5,028 signal poles, 155 overhead bridges, 3,169 street signs and 122 taxi signs. The signals run in simulated phases. The same source supplies 44 tiles of additional paving, including plazas, cycle paths and boardwalks. [Shopfronts](public/map/SHOPS.txt) use names and positions from OpenStreetMap. The [neighbourhood layer](public/map/NEIGHBOURHOODS.txt) uses 332 URA subzones, 255 NParks heritage tree records and 77 NHB monuments. A map pin can refer to a place without its own detailed model. Search locations can be offset from a mapped point to give the durian a clear place to land.

The [Singapore Cable Car](public/map/CABLE.txt) runs above the normal game too. A 21.6 m durian can take a low cabin, including the hanger. You must physically reach the capsule. There are six stations, eleven intermediate supports and 126 circulating cabins, including round SkyOrbs. Removing a station or pylon disconnects its adjacent spans. Locations follow the OpenStreetMap lines. Support heights, speeds, cable sag, cabin mixes and schedules are approximate.

The [harbour](public/map/HARBOUR.txt) has 916 vessels, including 30 that move, 506 cranes, 250 buoys and 5,406 lifts of containers. The layout comes from the working port layer in Fly Around SG. Positions, routes and speeds illustrate a busy port. They do not track live traffic. Water responds to speed, steering, ship impacts and pickups. You can still cross the strait freely.

The [Changi snapshot](public/map/CHANGI.txt) includes three runways, 796 taxiway ways, 179 apron polygons and 132 gate points. CAAS 2025 totals inform simulated air traffic. The outdoor Skytrain and apron vehicles follow scripted routes. [Seletar](public/swarm/seletar/SOURCES.txt) is a separate game visit. LTA registration data informs the mix of road vehicles.

[Surface MRT](public/map/MRT.txt) uses selected entrances and elevated running tracks on the North South and East West lines, including the Changi Airport branch. [Orchard Underground](public/swarm/orchard-underground/credits.txt) is a short playable interchange with illustrated interiors. Transit in the game follows packaged snapshots and simulated services. Check official information for actual journeys.

Consult the [CBD](public/map/CBD.txt), [civic architecture](public/map/CIVIC.txt), [MRT](public/map/MRT.txt), [Changi](public/map/CHANGI.txt) and [road fleet](public/map/TRANSPORT.txt) notes for model references and known simplifications.

Map © OpenStreetMap contributors. The derived OSM database is available under ODbL 1.0. See [sources and licences](public/map/CREDITS.txt), [street survey](public/map/streets/CREDITS.txt), [Fly Around SG source inventory](https://github.com/garfield-oo7/fly-around-sg/blob/c8254746c3e579b1c9bb9a5f6f60780d47d1383d/DATA_LICENSES.md) and [software notices](public/notices.txt). The original environmental and event clips were made with OpenAI Sound. Pickup effects use Web Audio.

## Rebuild the optional data pipeline

The generated layers ship with the game. These commands rebuild selected layers. Use the revisions and checksums in the layer notes where available. A current download can change geometry, service counts or IDs. The [map inventory check](tools/swarm/data-honesty/check.py) verifies counts against the packaged layers. Run it from the root with `python3 tools/swarm/data-honesty/check.py`.

For the following steps, use the linked Fly Around SG snapshot as `BASE`. Use Python 3.11+ with Shapely 2.1+, NumPy, SciPy, ContourPy 1.3+, pyproj 3 and osmium. In a separate `TRANSIT` folder, save the [NEA Hawker Centres GeoJSON](https://data.gov.sg/datasets/d_4a086da0a5553be1d89383cd90d07ecd/view) as `hawker.json`, [stops.min.json](https://data.busrouter.sg/v1/stops.min.json) as `stops.json` and [services.min.json](https://data.busrouter.sg/v1/services.min.json) as `services.json`. The latter two come from [Chee Aun’s SG Bus Data](https://github.com/cheeaun/sgbusdata), © LTA. For rail and aviation, use the pinned network.json in [MRT.txt](public/map/MRT.txt) and the BBBike extract in [CHANGI.txt](public/map/CHANGI.txt). Use the same .osm.pbf for expressways, shopfronts and the additional footbridges. Save the three GeoJSON files in [NEIGHBOURHOODS.txt](public/map/NEIGHBOURHOODS.txt) as `sub25.geojson`, `trees.geojson` and `mon.geojson` in `TRANSIT`. Extract all five [SingaRide archives](https://singaride.com/map-data/) into a shared `RIDE` directory, preserving the `data/` and `tiles/` folders.

Save the [LTA Bus Stop GeoJSON](https://data.gov.sg/datasets/d_3f172c6feb3f4f92a2f47d93eed2908a/view) in `TRANSIT` as `ltastops.geojson`. For residential blocks add [the HDB downloads](public/map/HDB.txt) to `TRANSIT` as `hdb.csv` and `hdb-buildings.geojson`.

Save the [five estate datasets](public/map/GROUNDS.txt) in `TRANSIT` under the filenames listed there.

Save the [four LTA GeoJSON files](public/map/JUNCTIONS.txt) in `TRANSIT` as `traffic-sign.geojson`, `signal-aspect.geojson`, `taxi-stop.geojson` and `school-zone.geojson`.

New snapshots can change IDs and service totals. Use an isolated checkout for regeneration.

```sh
python public/map/build_map.py "$BASE" public/map
python public/map/refine.py "$BASE"
python -B public/map/build_malls.py "$BASE"
python public/map/streets/build_streets.py "$BASE" public/map/streets
cp public/map/streets/index.json src/street-files.json
python public/map/streets/validate.py public/map/streets
python public/map/build_signs.py "$BASE"
python public/map/build_erp.py "$BASE"
node --import tsx atlas.ts "$BASE"
python public/map/build_harbour.py "$BASE"
python public/map/build_life.py "$BASE" "$TRANSIT"
python public/map/build_bays.py
python public/map/build_lanes.py
python public/map/build_yellow.py
python public/map/build_canopy.py
python public/map/mrt.py "$TRANSIT/network.json" src/mrt.json
python public/map/build_expressways.py "$TRANSIT/Singapore.osm.pbf"
python public/map/build_changi.py "$TRANSIT/Singapore.osm.pbf"
python public/map/build_shopfronts.py "$TRANSIT/Singapore.osm.pbf"
python public/map/build_wayfinding.py "$RIDE"
python public/map/build_footways.py "$RIDE"
python -B public/map/build_ecolinks.py "$TRANSIT/Singapore.osm.pbf"
python -B public/map/build_footbridges.py "$TRANSIT/Singapore.osm.pbf"
npm run arrivals
node --import tsx arrivals.ts | python public/map/build_neighbourhoods.py "$TRANSIT/sub25.geojson" "$TRANSIT/trees.geojson" "$TRANSIT/mon.geojson"
python -B public/map/build_verges.py "$BASE"
python public/map/build_corners.py "$RIDE"
python public/map/build_food_centre.py
node --import tsx arrivals.ts | python public/map/build_housing.py "$TRANSIT" "$TRANSIT/Singapore.osm.pbf"
npm run curbs
python -B public/map/build_walkways.py "$BASE"
node --import tsx tools/bay-models.ts "$BASE"
python -B public/map/build_passages.py "$BASE"
python -B public/map/build_stops.py
python -B public/map/build_bus_turns.py "$TRANSIT/Singapore.osm.pbf"
python -B public/map/build_platforms.py "$TRANSIT/ltastops.geojson"
python -B public/map/build_junctions.py "$TRANSIT/traffic-sign.geojson" "$TRANSIT/signal-aspect.geojson" "$TRANSIT/taxi-stop.geojson" "$TRANSIT/school-zone.geojson"
node --import tsx deck-approach-test.ts --apply
python -B public/map/build_grounds.py "$BASE" "$TRANSIT/carpark-outlines.geojson" "$TRANSIT/carparks.csv" "$TRANSIT/parking-lot.geojson" "$TRANSIT/parks.geojson" "$TRANSIT/recycling.geojson"
npm run test-grounds -- --all
npm run test-courts
# See public/map/ROWS.txt for the three URA files and the SingaRide extract.
python -B public/map/build_rows.py "$URA/conserved.geojson" "$URA/areas.geojson" "$URA/landuse.geojson" "$RIDE"
npm run test-rows
npm run test-tea
npm run test-junctions
npm run test-ecolinks
npm run test-greenery
npm run test-passages
npm run test-malls
npm run audit-roads
npm run audit-decks
npm run audit-surfaces
npm run badges
```

Keep the source credits with the data. The adapted databases, converters and attribution files are included in this repository. The [street data notes](public/map/RIDE.txt) link directly to the downloadable derived files. Verify the generated changes and repeated arrivals against the existing tests before updating the snapshot.
