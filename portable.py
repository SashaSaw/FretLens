"""Write a portable session without embedding source paths, video or library data."""
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

def export(folder, destination):
    folder, destination = Path(folder), Path(destination)
    data = json.loads((folder / "result.json").read_text())
    edits = folder / "edits.json"
    data["edits"] = json.loads(edits.read_text()) if edits.exists() else {}
    if "_rows" in data["edits"]:
        data["rows"] = data["edits"].pop("_rows")
    data["waves"] = {"mix": data["waves"]["mix"]}
    os.environ["PATH"] = "/opt/homebrew/bin:/usr/local/bin:" + os.environ["PATH"]
    with tempfile.TemporaryDirectory(dir=destination.parent) as work:
        work = Path(work)
        mix = work / "mix.m4a"
        minus = work / "minus.m4a"
        cmd = ["ffmpeg", "-nostdin", "-v", "error"]
        subprocess.run(cmd + ["-i", folder / "video.mp4", "-vn", "-c:a", "copy", mix], check=True)
        inputs = []
        for stem in ("bass", "vocals", "drums", "piano", "other"):
            inputs.extend(["-i", folder / (stem + ".m4a")])
        subprocess.run(cmd + inputs + ["-filter_complex", "amix=inputs=5:normalize=0,alimiter=limit=0.97:level=0:latency=1",
                      "-c:a", "aac", "-b:a", "160k", minus], check=True)
        tracks = [mix, folder / "guitar.m4a", minus]
        data["sizes"] = [track.stat().st_size for track in tracks]
        header = json.dumps(data, separators=(",", ":"), allow_nan=False).encode()
        if len(header)>16*1024**2:
            raise ValueError("Session is too long for the portable format")
        output = work / "session.fretlens"
        with output.open("wb") as out:
            out.write(b"FRETLENS")
            out.write(struct.pack("<I", len(header)))
            out.write(header)
            for track in tracks:
                with track.open("rb") as src:
                    shutil.copyfileobj(src, out)
        output.replace(destination)

if __name__ == "__main__":
    export(*sys.argv[1:])
