function prepareLibrary(){
 $('brand').replaceChildren(document.querySelector('header svg').cloneNode(true),element('strong','','FretLens'));
}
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
