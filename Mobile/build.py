"""Package a phone-specific interface with the shared tab and playback engine."""
from pathlib import Path
import re,base64,html,subprocess
mobile=Path(__file__).resolve().parent
mac=mobile.parent/'Mac'
web=mobile/'Web'
page=(web/'index.html').read_text()
for tag,path in [
    ('STYLE',web/'phone.css'),('APP',mac/'app.js'),('MIX',web/'phone.js'),
    ('LOOPHTML',mac/'loop.html'),('LOOPCSS',mac/'loop.css'),('LOOPJS',mac/'loop.js'),
    ('LIBRARY',mac/'library.js'),('SHELF',web/'shelf.js'),
    ('EDITING',mac/'editing.html'),('PLAYLISTS',mac/'playlists.html'),
    ('EDITCSS',mac/'editing.css'),('VOICING',mac/'voicing.css'),
    *((key.upper(),mac/(key+'.js')) for key in ('shapes','score','scrub','editor','direct'))
]:
    assert '@'+tag+'@' in page,tag
    page=page.replace('@'+tag+'@',path.read_text())
runtime=mobile/'node_modules/onnxruntime-web/dist'
if not runtime.exists():
    subprocess.run(['npm','ci','--ignore-scripts','--no-audit','--no-fund'],cwd=mobile,check=True)
packages=next((mobile.parent/'.venv/lib').glob('python*/site-packages'),None)
if not packages or not (packages/'basic_pitch').exists():
    raise SystemExit('Install basic-pitch==0.4.0 in the project .venv first. See Mobile/README.md.')
model=packages/'basic_pitch/saved_models/icassp_2022/nmp.onnx'
license_dir=next(packages.glob('basic_pitch-*.dist-info'))
notices='\n'.join((license_dir/name).read_text() for name in ('NOTICE','LICENSE'))
notices+='\n'+(web/'onnx-license.txt').read_text()
page=page.replace('@NOTICES@',html.escape(notices))
page=page.replace('@TRANSCRIBE@',(web/'transcribe.js').read_text())
# Inline the pinned single-thread factory. file:// WebKit cannot import a
# second blob module from inside its worker, even when created on the same page.
factory=(runtime/'ort-wasm-simd-threaded.mjs').read_text().split('export default ortWasmThreaded;')[0]
loader=(runtime/'ort.wasm.min.js').read_text()
dynamic='(await import(/*webpackIgnore:true*/e)).default'
assert loader.count(dynamic)==1 and 'var ortWasmThreaded' in factory
worker='\n'.join([factory.replace('import.meta.url','"file:///worker.js"'),
                  loader.replace(dynamic,'ortWasmThreaded'),(web/'worker.js').read_text()])
page=page.replace('@WORKER@',worker)
for tag,path in [('MODEL',model),('WASM',runtime/'ort-wasm-simd-threaded.wasm')]:
    page=page.replace('@'+tag+'@',base64.b64encode(path.read_bytes()).decode())
assert not re.search(r'@[A-Z]+@',page)
out=mobile/'build'
out.mkdir(exist_ok=True)
(out/'index.html').write_text(page)
