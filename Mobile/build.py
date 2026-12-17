"""Bundle the shared score, library and editor with the offline phone adapter."""
from pathlib import Path
import re
mobile=Path(__file__).resolve().parent
mac=mobile.parent/'Mac'
def source(name):return (mac/name).read_text()
page=source('studio.html').replace('<meta charset="utf-8">','<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">')
page=page.replace('media-src file:', 'media-src blob:').replace('<main hidden>', '<input id="pickFile" type="file" hidden><main hidden>')
page=page.replace('<div class="editActions">','<select id="phoneMix" aria-label="Track" onchange="switchAudio(+this.value)"><option value="0">Original</option><option value="1">Guitar only</option><option value="2">No guitar</option></select><div class="editActions">')
page=page.replace('Import video','Import session').replace("send('portable')","void 0")
page=page.replace('@APP@',source('app.js')).replace('@STYLE@',source('style.css')+(mobile/'Web/phone.css').read_text())
for feature in ('shapes','score','scrub','editor','library','direct'):
    page=page.replace('@'+feature.upper()+'@',source(feature+'.js'))
page=page.replace('@MIX@',(mobile/'Web/phone.js').read_text())
page=page.replace("window.webkit.messageHandlers.studio.postMessage({op,...obj})","phoneMessage(op,obj)")
page=page.replace("v.src=id+'/video.mp4'","v.src=media[0]").replace("Import a video","Import a session").replace("Separate tracks and build a guitar tab on this Mac.","Choose a .fretlens file from Send to phone on your Mac.").replace("Import a performance","Import a session")
page=page.replace("if(v.readyState<2||!v.videoWidth)return;","return;")
page=page.replace('Use the arrow keys to step through the tab.', 'Use the step buttons to move between notes.')
page=page.replace('Math.floor(Math.sqrt(48000000','Math.floor(Math.sqrt(14000000')
page=page.replace('image.width=600;image.height=308','image.width=300;image.height=154').replace('c.scale(2,2);c.textBaseline','c.scale(1,1);c.textBaseline').replace('board.width=600;board.height=308','board.width=300;board.height=154')
assert not re.search(r'@[A-Z]+@',page)
out=mobile/'build'
out.mkdir(exist_ok=True)
(out/'index.html').write_text(page)
