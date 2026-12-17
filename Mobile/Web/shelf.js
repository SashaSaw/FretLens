function prepareLibrary(){}
function splitTitle(title){return title.split(/\s+[·–—-]\s+/,2)}
function artwork(seed){
 const art=element('div','art');
 const hash=Array.from(seed).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
 const [bg,ink,disc]=[['#e6a486','#602d48','#f5d696'],['#88dbbf','#113d40','#e4f98f'],['#aba4eb','#3f387e','#ffc18f'],['#e9cd72','#763d29','#fc977c']][hash%4];
 const lines=Array.from({length:16},(_,i)=>'<path d="M-20 '+(58+i*5)+' Q32 '+(8+i*3)+' 59 '+(59+i*2)+' T126 42"/>').join('');
 art.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><rect width="100" height="100" fill="'+bg+'"/><circle cx="'+(24+hash%52)+'" cy="37" r="26" fill="'+disc+'"/><g fill="none" stroke="'+ink+'" stroke-width="2.4" transform="rotate('+(hash%50-25)+' 50 50)">'+lines+'</g></svg>';
 return art
}
function caption(song){
 const [title,artist]=splitTitle(song.title);
 const label=element('div','song');
 label.append(element('b','',title),element('small','',artist||(song.video?'Video tab':'Guitar tab')));
 return label
}
function renderLibrary(){
 const active=state.playlists.find(p=>p.id===page),lists=page==='lists';
 const query=$('find').value.trim().toLowerCase();
 const recent=[...songs].sort((a,b)=>(state.history[b.id]?.opened||b.imported)-(state.history[a.id]?.opened||a.imported));
 const items=active?active.songs.map(k=>songs.find(s=>s.id===k)).filter(Boolean):lists?state.playlists:page==='all'?[...songs].sort((a,b)=>a.title.localeCompare(b.title)):recent;
 const shown=items.filter(s=>(s.title||s.name).toLowerCase().includes(query));
 document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('current',i===(active||lists?2:page==='home'?0:1)));
 $('heading').textContent=active?.name||(lists?'Playlists':page==='all'?'All songs':'Your library');
 $('find').placeholder=lists?'Search playlists':'Search songs';
 $('manage').hidden=!active&&!lists;
 $('manage').textContent=active?'Edit':'+ New';
 $('manage').onclick=()=>editPlaylist(active||null);
 $('spotlight').replaceChildren();$('cards').replaceChildren();
 const home=page==='home'&&!query;
 $('sections').hidden=!home||!recent.length;
 if(home&&recent.length){
  const s=recent[0],pos=state.history[s.id]?.position||0;
  const card=action('',()=>openSong(s.id),'hero'),info=caption(s),start=element('span','start');
  icon(start,'play');start.append(pos?'Resume  '+clock(pos):'Start practice');
  info.prepend(element('span','eyebrow',pos?'PICK UP WHERE YOU LEFT OFF':'LATEST IMPORT'));
  info.append(start);card.append(artwork(s.title),info);
  $('spotlight').append(card);$('sectionName').textContent='Recent songs'
 }
 if(!shown.length){
  const empty=element('div','empty');
  if(query)empty.append(element('h2','','No matches'),element('p','','Try another search.'));
  else{
   const collection=lists||active;
   empty.append(artwork('FretLens'),element('h2','',collection?'Build a practice set':'Bring your tabs with you'),
    element('p','',collection?'Group songs you want to practise together.':'Choose a guitar video to generate your first tab, or import a session from your Mac.'),
    action(collection?active?'Choose songs':'Create playlist':'Import',()=>collection?editPlaylist(active||null):send('import'),'primary'))
  }
  $('cards').append(empty)
 }
 for(const s of shown){
  const row=element('div','row'),open=action('',()=>lists?selectPage(s.id):openSong(s.id),'open');
  open.append(artwork(s.title||s.name));
  if(lists){
   const name=element('div','song');
   name.append(element('b','',s.name),element('small','',s.songs.length+(s.songs.length===1?' song':' songs')));
   open.append(name);row.append(open,action('Edit',()=>editPlaylist(s)))
  }else{
   open.append(caption(s),element('small','',clock(s.duration)));
   const add=action('',()=>assignSong(s.id));icon(add,'add');add.setAttribute('aria-label','Add to playlist');
   row.append(open,add)
  }
  $('cards').append(row)
 }
}
