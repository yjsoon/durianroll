Singapore street survey for Roll Lah!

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
