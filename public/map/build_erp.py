"""Extract the physical ERP survey already projected by Fly Around SG.

python public/map/build_erp.py /path/to/fly-around-sg
Run from the repository root. The output is data, not executable code.
Attribution and licence details in CREDITS.txt under the LTA and OSM entries.
"""
import ast
import json
import math
import sys
from pathlib import Path

source = Path(sys.argv[1]) / "src/island/gantries.ts"
text = source.read_text().split("export const ERP:", 1)[1].split("=", 1)[1]
entries = ast.literal_eval(text.strip().removesuffix(";"))
assert entries and all(len(row) == 5 for row in entries)
for x, z, u, v, h in entries:
    assert 4 < math.hypot(u - x, v - z) < 65
    assert 4.5 < h <= 8
data = json.dumps(entries, separators=(",", ":")) + "\n"
for path in ("src/erp.json", "public/map/erp.json"):
    Path(path).write_text(data)
print(len(entries), "physical ERP frames")
