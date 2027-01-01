"""Rebuild the browser's local model cache from the checked-in GLB files."""

import argparse
import base64
from pathlib import Path
import re
import tempfile

root = Path(__file__).resolve().parents[1]


def build(destination):
    models = sorted((root / "GLB").glob("*.glb"), key=lambda path: path.name)
    if len(models) != 119:
        raise ValueError(f"Expected 119 models in GLB. Found {len(models)}.")
    if {path.stem for path in models if path.stem.endswith("-I7")} != {"JP-I7"}:
        raise ValueError("Expected JP-I7.glb as the only Lunara model in GLB.")
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = tempfile.NamedTemporaryFile(dir=destination.parent, delete=False)
    try:
        with temporary as stream:
            stream.write(b"window.cacheGLB={};\r\n")
            for path in models:
                if not re.fullmatch(r"[A-Z0-9-]+", path.stem):
                    raise ValueError(f"Invalid model identifier {path.stem!r}")
                model = path.read_bytes()
                if model[:8] != b"glTF\x02\x00\x00\x00" or int.from_bytes(model[8:12], "little") != len(model):
                    raise ValueError(f"Invalid GLB file {path.name}. Check the model checkout.")
                stream.write(f"cacheGLB['{path.stem}']='".encode("ascii"))
                stream.write(base64.b64encode(model))
                stream.write(b"';\r\n")
        Path(temporary.name).replace(destination)
    finally:
        Path(temporary.name).unlink(missing_ok=True)
    print(f"Packed {len(models)} models into {destination}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=root / "vendor" / "offline.js")
    build(parser.parse_args().output)
