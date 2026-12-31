"""Check and package the portable Windows directory."""

import sys
import zipfile
from pathlib import Path

folder, output = (Path(arg).resolve() for arg in sys.argv[1:])
if folder in output.parents:
    raise ValueError("Keep the release archive outside the game directory")
temporary = output.with_suffix(".partial")
with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED, compresslevel=4) as release:
    for item in sorted(folder.rglob("*")):
        if item.is_file():
            release.write(item, Path(output.stem) / item.relative_to(folder))
with zipfile.ZipFile(temporary) as release:
    broken = release.testzip()
    if broken:
        raise ValueError(f"Corrupt ZIP entry {broken}")
    print(f"Verified {len(release.infolist())} entries")
temporary.replace(output)
print(output)
