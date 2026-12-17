let songs=[],state={playlists:[],history:{}},page='home',editing=null,assigning=null;
function element(tag,cls,content){
 const el=document.createElement(tag);el.className=cls;if(content!==undefined)el.textContent=content;return el
}
function action(label,fn,cls=''){
 const b=element('button',cls,label);b.type='button';b.onclick=fn;return b
}
function persist(){send('library',{state})}
function catalog(list,saved,showHome){
 songs=list;state={playlists:[],history:{},...saved};
 if(!showHome)return;
 d=null;id=null;playhead?.cancel();playhead=null;
 $('home').hidden=false;document.querySelector('main').hidden=true;
 prepareLibrary()
 renderLibrary()
}
function remember(){
 if(!id||!state.history[id]||!Number.isFinite(v.currentTime))return;
 state.history[id].position=v.ended?0:v.currentTime;persist()
}
function onSongOpened(key){
 const old=state.history[key]?.position||0;
 state.history[key]={opened:Date.now()/1000,position:old};persist();
 v.onloadedmetadata=()=>{if(old>0&&old<d.duration-1)seek(old)}
}
v.addEventListener('pause',remember);
v.addEventListener('seeked',()=>{if(!scrub&&v.paused)remember()});
v.addEventListener('timeupdate',()=>{
 if(!scrub&&state.history[id]&&Math.abs(v.currentTime-state.history[id].position)>5)remember()
});
function leavePlayer(){
 clearNote();
 hideVoicing();
 cancelTap();abandonGesture();
 finishScrub(false);v.pause();remember();clearLoop()
}
function goHome(){leavePlayer();send('home')}
function openSong(key){if(id)leavePlayer();send('select',{id:key})}
function selectPage(key){page=key;$('find').value='';renderLibrary();document.querySelector('.shelf').scrollTop=0}
@SHELF@
function choices(box,items,selected){
 box.replaceChildren();
 for(const [key,title] of items){
  const label=element('label','choice'),check=element('input','');
  check.type='checkbox';check.value=key;check.checked=selected.includes(key);
  label.append(check,element('span','',title));box.append(label)
 }
 if(!items.length)box.append(element('p','hint',box===$('choices')?'Import songs later and add them here.':'Create your first playlist below.'))
}
function picked(box){return Array.from(box.querySelectorAll('input:checked'),el=>el.value)}
function editPlaylist(p=null,seed=[]){
 editing=p;$('editorHeading').textContent=p?'Edit playlist':'New playlist';
 $('listName').value=p?.name||'';$('removeList').hidden=!p;
 choices($('choices'),songs.map(s=>[s.id,s.title]),p?.songs||seed);
 $('listEditor').showModal();$('listName').focus()
}
$('listForm').onsubmit=e=>{
 e.preventDefault();const name=$('listName').value.trim();if(!name)return $('listName').focus();
 const p=editing||{id:'list-'+Date.now(),songs:[]};
 const chosen=picked($('choices'));p.name=name;
 p.songs=[...p.songs.filter(k=>chosen.includes(k)),...chosen.filter(k=>!p.songs.includes(k))];
 if(!editing)state.playlists.push(p);
 persist();$('listEditor').close();selectPage(p.id)
};
function removePlaylist(){$('deleteConfirm').showModal()}
function deletePlaylist(){
 state.playlists=state.playlists.filter(p=>p!==editing);
 persist();$('deleteConfirm').close();$('listEditor').close();selectPage('home')
}
function assignSong(key){
 assigning=key;$('assignTitle').textContent=songs.find(s=>s.id===key)?.title;
 choices($('membership'),state.playlists.map(p=>[p.id,p.name]),state.playlists.filter(p=>p.songs.includes(key)).map(p=>p.id));
 $('assign').showModal()
}
function saveMembership(){
 const chosen=picked($('membership'));
 for(const p of state.playlists){
  if(chosen.includes(p.id)){if(!p.songs.includes(assigning))p.songs.push(assigning)}
  else p.songs=p.songs.filter(k=>k!==assigning)
 }
 persist();$('assign').close();renderLibrary()
}
function newFromSong(){$('assign').close();editPlaylist(null,[assigning])}
