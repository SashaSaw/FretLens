#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
for tool in swiftc uv ffmpeg codesign; do
  command -v "$tool" >/dev/null || { echo "Missing $tool. See README.md for prerequisites."; exit 1; }
done
for dir in .venv .stems; do
  if [[ ! -x "$dir/bin/python" ]]; then uv venv --python 3.11 "$dir"; fi
done
uv pip install --python .venv/bin/python numpy scipy opencv-python-headless onnxruntime
uv pip install --python .venv/bin/python --no-deps basic-pitch==0.4.0
uv pip install --python .stems/bin/python torch==2.6.0 torchaudio==2.6.0 demucs==4.1.0 soundfile
.stems/bin/python -c 'from demucs.pretrained import get_model; print("Cached sources:", get_model("htdemucs_6s").sources)'
bash Mac/build.sh
codesign --verify FretLens.app
echo "Ready. Run open FretLens.app"
