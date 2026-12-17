"""Package a phone-specific interface with the shared tab and playback engine."""
from pathlib import Path
import re
mobile=Path(__file__).resolve().parent
mac=mobile.parent/'Mac'
web=mobile/'Web'
page=(web/'index.html').read_text()
for tag,path in [
    ('STYLE',web/'phone.css'),('APP',mac/'app.js'),('MIX',web/'phone.js'),
    ('LIBRARY',mac/'library.js'),('SHELF',web/'shelf.js'),
    ('EDITING',mac/'editing.html'),('PLAYLISTS',mac/'playlists.html'),
    ('EDITCSS',mac/'editing.css'),('VOICING',mac/'voicing.css'),
    *((key.upper(),mac/(key+'.js')) for key in ('shapes','score','scrub','editor','direct'))
]:
    assert '@'+tag+'@' in page,tag
    page=page.replace('@'+tag+'@',path.read_text())
assert not re.search(r'@[A-Z]+@',page)
out=mobile/'build'
out.mkdir(exist_ok=True)
(out/'index.html').write_text(page)
