Singapore street survey for Durian Roll

Files are gzip-compressed UTF-8 JSON. To rebuild with Python 3.10+ and
Shapely 2.1+, run python build_streets.py /path/to/fly-around-sg streets
against the exact snapshot in CREDITS.txt, then python validate.py streets.
The accompanying styles.json describes paint from the base street renderer.

The filenames are cx_cz.bin with cx = floor(x/2048), cz = floor(z/2048).
The index.json file lists all 193 chunks with available detailed data.
Positions are world metres relative to 1.285° N, 103.856° E, with x east
and z south. All paths and polygon rings are flat arrays [x,z,x,z,...].
Paths may meet at 512 m tile boundaries. Polygon rings close implicitly.
All bearings are degrees clockwise from north. For h = bearing × π/180,
the forward vector is [sin(h),-cos(h)] and right is [cos(h),sin(h)].

Surveyed street layers
kerb       Kerb edge paths. A typical raised edge is 0.15 m high.
foot       Footpath centrelines. Render the walking surface 1.9 m wide.
cross      Paths across the road, in the direction pedestrians walk.
           For a zebra use bars 3.0 × 0.56 m at 1.1 m centres, with the
           long axis across the path. Skip zebra bars for signal crossings.
lane       Each row is [typeCode, x,z, x,z, ...] at street level.
arrow      Each row is [x,z,bearingDeg,typeCode]. Approximate length 4 m.
bollard    Each row is [x,z].
link       Covered walkway outer rings.
rail       Railing paths.
bus        [x,z,faceBearingDeg,roadName] per bus stop. Only x and z are
           surveyed. The name and orientation are inferred from the nearest
           eligible road within 25 m. Empty road names are possible. The
           source supplies neither bus routes nor measured shelter outlines.
           The separate life.bin file pairs LTA stop codes with services.

Derived layers
shelter    Roof ring per bus index, estimated from the nearby road heading.
           The typical roof is 9.4 × 2.6 m at about 2.8 m above the ground.
           The roof centre may sit up to 3 m behind the stop. 27 of the 5,201
           points have no suitable nearby road. These have [] in shelter.
signals    Indices into cross for paths within 4 m of dotted A4 markings.
           This is a signalisation estimate, not real-time traffic data.
rd         Asphalt areas made from kerb geometry and road centrelines.
           Each polygon is [outerRing, ...holeRings]. Small overlaps across
           source tile boundaries are deliberate. Road centrelines remain
           useful for minor streets outside the surveyed asphalt geometry.

Lane styles and arrow guide
Read styles.json lane[typeCode] as [colour, width, dash, gap, pairSpacing,
zigzag] with numeric fields in metres. Missing values default to zero. Zero
dash gives a solid stroke. Zero width means skip. Pair spacing draws two
lines at plus and minus half the spacing. Zigzag is the offset to alternate
every metre. W, Y and R colours mean white, yellow and red respectively.

F is solid white, I is double yellow, H is double white. A, B and C groups
are dashed. A4 gives crossing dots. J and M include white stop bars. N marks
yellow boxes. L is a wide yellow bus-lane edge. Q1 and Q2 are double red
bus-lane markings. Keep yellow box corners sharp. K, O and P are zigzags.

The arrow lookup gives S straight, L left, R right and U turn back. Combined
codes draw each branch. Lowercase l and r mean slight left or right. Arrow
type J is yellow and other arrows are white.

Geometry has been checked for finite coordinates, valid polygons, matched
bus and shelter records and consistent crossing references. These data are
for a stylised game and are unsuitable for routing or surveying.

Kerbside yellow lines
Run python public/map/build_yellow.py after generating the street data.
This infers a signed offset from each type I, O or P paint axis towards
the carriageway. src/kerb-shifts.json stores pairs of zero-based lane
index and signed centimetres by street tile. The renderer offsets each
selected stroke along its normals and joins the zigzags across bends.
The original surveyed features and traffic paths remain unchanged.

For each candidate the probes at 1.25 m to either side must generally
agree on the side of the asphalt. A second comparison samples at most
0.75 m apart and checks asphalt and kerb clearance for the paint width,
spacing and zigzag. It rejects any correction that introduces a new
conflict at a sampled point. It also rejects strokes with over 8% of
samples still in conflict. The data has 12,115 accepted corrections on
152 tiles. Of 532,162 probes on those strokes, 245,473 failed before
and 2,219 after the correction. The tests cover this adjusted subset.
Ambiguous paint geometry remains unchanged. Use --check to repeat
the probe comparison and validate the generated table.

Stray road paint
Run python public/map/build_paint_mask.py after generating the base,
street, grounds, expressway and wildlife bridge layers. Requires Python
3.10+, NumPy and Shapely 2.1+. Append --check to verify the table.

src/paint-mask.json is a rendering filter. Its arrow indices and empty
lane lists suppress features with no nearby roadway in the game. Other
lane entries contain short portions of the original lines to keep. All
indices are zero-based within the current street tile. The tile records,
signals, kerb corrections, traffic and pickup placement remain unchanged.

The test includes neighbouring tiles, checks road widths, asphalt, kerbs,
railings, crossings, parking, cycle paths and separately drawn flyovers.
It looks for gaps over 10 m, including intermediate probes on long lines.
On lines with both supported and unsupported spans, it samples every
0.25 m or less and trims the whole excursion back to a 2 m margin.
Seven long A4 dotted lines forming a rectangle across several Tampines
blocks are also omitted. This is a conservative visual adjustment based
on the map layers available in the game. It cannot determine road works,
opening dates or the presence of paint on the actual road.

This version checks 417,196 lane lines and 107,783 arrows on 193 tiles,
omits 144 lines and 44 arrows and trims 32 further lines. To check the
fragment positions and the rendered park at Outram, run
node --import tsx district-roads-test.ts from the project root.

Estimated lane dividers
Run python public/map/build_lane_gaps.py after the paint mask, traffic,
junction and wayfinding layers. Append --check to verify the generated
table without overwriting it. This pass uses the same dependencies as the
paint mask. The optional dashes are illustrative. They change no speed
limits, traffic paths, stopping positions or routing.

Keep unmarked lengths over 44 m on one-way roads with a nominal width
of 2 to 5 lanes at 3.4 m each. Sample the centreline at 3 m intervals.
Avoid junctions, other roads, approach markings, kerbs and stops, and
omit any road with separate inferred through lanes. Add only dashed
white dividers. Recheck that the rounded lines have at least 20 cm of
asphalt on each side and stay further than these minimum clearances.

    1 m from rails, kerbs and footpaths
    6 m from lane paint and arrows
   18 m from crossings, signals and painted words
   24 m from expressways and major viaducts
   52 m from stop positions

The renderer draws src/lane-gaps.json with the ordinary B stroke in
short pieces per street tile. These 540 pieces cover 26.3 km of road
centrelines on 53 named roads. This is an estimate of the portion of
the game with missing paint. It cannot measure actual lane counts or
the extent of recent road works.

Examples to inspect in a local game camera, using x, z, diameter and
clockwise yaw in radians. Set tilt to zero and street time to 5 s.

  Ang Mo Kio Avenue 6       -1499  -11282  6.0  5.90
  Airport Boulevard         14646   -7658  6.0  0.39
  Tampines Avenue 12         9800   -8609  4.8  4.16
  Pasir Panjang Drive 14    -7961     790  8.0  2.11
