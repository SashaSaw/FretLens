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
 $('brand').replaceChildren(document.querySelector('header svg').cloneNode(true),element('strong','','FretLens'));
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
 cancelTap();abandonGesture();
 finishScrub(false);v.pause();remember();clearLoop()
}
function goHome(){leavePlayer();send('home')}
function openSong(key){if(id)leavePlayer();send('select',{id:key})}
function selectPage(key){page=key;$('find').value='';renderLibrary();document.querySelector('.shelf').scrollTop=0}
function cover(song){
 const box=element('div','cover');
 if(song.hasCover){
  const img=element('img','');img.src=song.id+'/cover.jpg';img.alt='';box.append(img)
 }
 box.append(element('span','duration',clock(song.duration)));
 const pos=state.history[song.id]?.position||0;
 if(pos>0){const line=element('i','progressLine');line.style.width=Math.min(100,pos/song.duration*100)+'%';box.append(line)}
 return box
}
function songCard(song){
 const card=element('article','songCard');
 const open=action('',()=>openSong(song.id),'openCard');
 open.append(cover(song),element('strong','songTitle',song.title),element('small','',song.count+' attacks   ·   '+new Date(song.imported*1000).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})));
 const add=action('＋',()=>assignSong(song.id),'addSong');add.title='Add to playlists';
 card.append(open,add);return card
}
function renderLibrary(){
 const active=state.playlists.find(p=>p.id===page);
 const search=$('find').value.trim().toLowerCase();
 const recent=[...songs].sort((a,b)=>(state.history[b.id]?.opened||b.imported)-(state.history[a.id]?.opened||a.imported));
 const items=active?active.songs.map(k=>songs.find(s=>s.id===k)).filter(Boolean):page==='all'?[...songs].sort((a,b)=>a.title.localeCompare(b.title)):recent;
 const shown=items.filter(s=>s.title.toLowerCase().includes(search));
 const nav=(key,title,count)=>{
  const btn=action('',()=>selectPage(key),'navItem'+(page===key?' active':''));
  btn.append(element('span','',title),element('small','',count));return btn
 };
 $('navigation').replaceChildren(nav('home','Recently opened',songs.length),nav('all','All songs',songs.length));
 $('collections').replaceChildren(...state.playlists.map(p=>nav(p.id,p.name,p.songs.length)));
 if(!state.playlists.length)$('collections').append(action('＋  Create a playlist',()=>editPlaylist(),'firstList'));
 $('heading').textContent=active?.name||(page==='all'?'All songs':'Your library');
 $('spotlight').replaceChildren();
 if(page==='home'&&!search){
  const song=recent[0];
  if(song){
   const feature=action('',()=>openSong(song.id),'feature');
   const caption=element('div','caption'),pos=state.history[song.id]?.position||0;
   caption.append(element('small','eyebrow',pos?'CONTINUE PRACTISING':'LATEST IMPORT'),element('h2','',song.title),element('span','start','▶   '+(pos?'Resume at '+clock(pos):'Open session')));
   feature.append(cover(song),caption);$('spotlight').append(feature)
  }
  const add=action('',()=>send('import'),'importCard');
  add.append(element('span','plus','＋'),element('h2','','Import a video'),element('span','','Separate tracks and build a guitar tab on this Mac.'));
  $('spotlight').append(add)
 }
 $('actions').replaceChildren();
 if(active)$('actions').append(action('Edit playlist',()=>editPlaylist(active)));
 else $('actions').append(action('＋  New playlist',()=>editPlaylist()));
 $('sectionName').textContent=search?'Search results':active?shown.length+' song'+(shown.length===1?'':'s'):page==='home'?'Recently opened':'A – Z';
 $('cards').replaceChildren(...shown.map(songCard));
 $('noResults').textContent=shown.length?'':search?'No matching songs.':active?'Choose Edit playlist to add songs.':'Import a performance to start your collection.'
}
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
