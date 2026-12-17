#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
app="$PWD/FretLens.app/Contents"
mkdir -p "$app/MacOS" "$app/Resources"
cat > "$app/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleName</key><string>FretLens</string>
<key>CFBundleExecutable</key><string>FretLens</string>
<key>CFBundleIdentifier</key><string>local.fretlens.studio</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>1.9.1</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleIconFile</key><string>FretLens</string>
<key>NSHighResolutionCapable</key><true/>
<key>EngineRoot</key><string>$PWD</string>
</dict></plist>
PLIST
.venv/bin/python - <<'PY'
from pathlib import Path
import cv2,numpy as np,tempfile,subprocess
out=Path('FretLens.app/Contents/Resources')
page=Path('Mac/studio.html').read_text()
for name in ('app','shapes'):
    page=page.replace('@'+name.upper()+'@',Path('Mac/'+name+'.js').read_text())
page=page.replace('@LIBRARY@',Path('Mac/library.js').read_text())
page=page.replace('@DIRECT@',Path('Mac/direct.js').read_text())
page=page.replace('@EDITOR@',Path('Mac/editor.js').read_text())
page=page.replace('@SCRUB@',Path('Mac/scrub.js').read_text())
page=page.replace('@STYLE@',Path('Mac/style.css').read_text())
page=page.replace('@MIX@',Path('Mac/mix.js').read_text()).replace('@SCORE@',Path('Mac/score.js').read_text())
for tag,file in [('LOOPHTML','loop.html'),('LOOPCSS','loop.css'),('LOOPJS','loop.js'),('REVIEW','review.js'),('EDITING','editing.html'),('PLAYLISTS','playlists.html'),('SHELF','shelf.js'),('EDITCSS','editing.css'),('VOICING','voicing.css')]:
    page=page.replace('@'+tag+'@',Path('Mac',file).read_text())
(out/'studio.html').write_text(page)
with tempfile.TemporaryDirectory() as tmp:
    folder=Path(tmp)/'FretLens.iconset'
    folder.mkdir()
    icon=np.zeros((1024,1024,4),np.uint8)
    y,x=np.indices(icon.shape[:2])
    mask=np.hypot(np.maximum(abs(x-512)-240,0),np.maximum(abs(y-512)-240,0))<=184
    icon[mask]=[189,228,121,255]
    for i,h in enumerate([68,157,244,185,105,48]):
        cv2.line(icon,(232+i*112,512-h),(232+i*112,512+h),(36,44,15,255),62)
    for n in (16,32,128,256,512):
        for scale in (1,2):
            cv2.imwrite(str(folder/('icon_%dx%d%s.png'%(n,n,'@2x' if scale==2 else ''))),cv2.resize(icon,(n*scale,n*scale),interpolation=cv2.INTER_AREA))
    import struct
    def chunk(key,b):return key.encode()+struct.pack('>I',len(b)+8)+b
    icons=b''.join(chunk(key,cv2.imencode('.png',cv2.resize(icon,(n,n),interpolation=cv2.INTER_AREA))[1].tobytes()) for key,n in zip(('icp4','icp5','icp6','ic07','ic08','ic09','ic10'),(16,32,64,128,256,512,1024)))
    (out/'FretLens.icns').write_bytes(chunk('icns',icons))

PY
swiftc -module-cache-path /tmp/fret-swift-cache Mac/main.swift Mac/Mixer.swift -o "$app/MacOS/FretLens"
codesign --force --sign - "$PWD/FretLens.app"
