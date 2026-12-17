// Offline app shell. The phone has no server credentials and no network dependency.
let database,media=[],entries=[],selectedTrack=0;
const tracks=[],labels={},colors={mix:'#8ae2cc'};
function record(store,key,value){
 return new Promise((ok,fail)=>{
  const read=value===undefined,tx=database.transaction(store,read?'readonly':'readwrite');
  const bucket=tx.objectStore(store);
  const req=read?(key?bucket.get(key):bucket.getAll()):bucket.put(value,key);
  tx.oncomplete=()=>ok(req.result);tx.onabort=()=>fail(tx.error)
 })
}
function mobileError(e){failure(e.message||'Unable to read this session.')}
async function phoneMessage(op,payload){
 try{
  switch(op){
  case 'ready':{
   database=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('FretLens',1);
    req.onupgradeneeded=()=>['songs','files','corrections'].forEach(name=>req.result.createObjectStore(name));
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
   });
   $('pickFile').onchange=importPhone;
   $('pickVideo').onchange=e=>{
    const file=e.target.files[0];e.target.value='';importVideo(file)
   };
   $('analysis').oncancel=e=>{e.preventDefault();cancelAnalysis()};
   return phoneHome()
  }
  case 'library':localStorage.setItem('library',JSON.stringify(payload.state));break;
  case 'home':phoneHome();break;
  case 'import':$('importOptions').showModal();break;
  case 'select':await openPhone(payload.id);break;
  case 'edits':await record('corrections',payload.id,payload.changes);break
  }
 }catch(e){mobileError(e)}
}
async function phoneHome(){
 entries=await record('songs');
 for(const url of media)URL.revokeObjectURL(url);
 media=[];
 catalog(entries,JSON.parse(localStorage.getItem('library')||'{}'),true)
}
async function readPhone(file){
 const prefix=new Uint8Array(await file.slice(0,12).arrayBuffer());
 if(prefix.length!==12||new TextDecoder().decode(prefix.subarray(0,8))!=='FRETLENS')throw Error('Choose a .fretlens session exported by the Mac app.');
 let pos=12+new DataView(prefix.buffer).getUint32(8,true);
 if(pos>16*1024*1024+12||pos>=file.size)throw Error('Invalid session header.');
 const data=JSON.parse(await file.slice(12,pos).text());
 if(!Object.entries(data.edits||{}).every(([key,shape])=>
    Number.isInteger(+key)&&+key>=0&&+key<=data.duration*1000&&
    (shape===null||Array.isArray(shape)&&shape.length===6&&shape.every(f=>Number.isInteger(f)&&f>=-1&&f<=22))))throw Error('Invalid fret edits.');
 if(typeof data.title!=='string'||!Number.isFinite(data.duration)||data.duration<=0||data.duration>14400||
    !Array.isArray(data.sizes)||data.sizes.length!==3||data.sizes.some(n=>!Number.isSafeInteger(n)||n<=0)||
    data.sizes.reduce((a,b)=>a+b,pos)!==file.size||!Array.isArray(data.rows)||
    !data.rows.every(r=>Number.isFinite(r.time)&&Array.isArray(r.frets)&&r.frets.length===6&&r.frets.every(f=>Number.isInteger(f)&&f>=-1&&f<=22))||
    !Array.isArray(data.events)||!data.events.every(e=>Array.isArray(e)&&e.length===4&&e.every(Number.isFinite)&&e[0]>=0&&e[3]<=data.duration+2))
   throw Error('Incomplete session. Export a new copy on your Mac.');
 const audio=data.sizes.map(n=>{const piece=file.slice(pos,pos+n,'audio/mp4');pos+=n;return piece});
 return {data,audio}
}
async function importPhone(){
 const file=$('pickFile').files[0];if(!file)return;
 $('pickFile').value='';
 try{
  const {data}=await readPhone(file);
  const copy=new Blob([await file.arrayBuffer()]);
  const key='session-'+Date.now();
  await record('files',key,copy);
  await record('songs',key,{id:key,title:data.title,duration:data.duration,count:data.rows.length,imported:Date.now()/1000});
  entries=await record('songs');songs=entries;
  await openPhone(key)
 }catch(e){mobileError(e)}
}
async function openPhone(key){
 const saved=await record('files',key);
 const {data,audio}=saved.clip?{data:saved.data,audio:[saved.clip]}:await readPhone(saved);
 const changes=await record('corrections',key);
 for(const url of media)URL.revokeObjectURL(url);
 media=audio.map(blob=>URL.createObjectURL(blob));
 if(!state.layout)state.layout='sheet';
 $('workspace').scrollTop=0;
 $('zoom').value=state.seconds||'3';
 load(entries,key,data,null,changes||data.edits)
}
function sync(){}
function showVideo(visible){
 v.hidden=!visible;
 $('toggleVideo').textContent=visible?'Hide video':'Show video';
 document.querySelector('main').toggleAttribute('data-video',visible)
}
function makeMixer(){
 $('toggleVideo').hidden=media.length!==1;
 $('mixControl').hidden=media.length===1;
 showVideo(media.length===1&&innerHeight>650);
 $('artist').textContent='';
 selectedTrack=0;
 updateMix()
}
function switchAudio(n){
 $('tracks').close();if(n===selectedTrack)return;
 const time=v.currentTime,resume=!v.paused;
 v.pause();selectedTrack=n;updateMix();
 v.onloadedmetadata=()=>{seek(time);if(resume)v.play().catch(mobileError)};
 v.src=media[n];v.playbackRate=+$('speed').value
}
v.onplay=()=>icon($('play'),'pause');
v.onpause=()=>icon($('play'),'play');
v.onerror=()=>failure('Could not play this track. Try importing the session again.');

const icons={
 mark:'M2 10v4m4-8v12M10 2v20m4-17v14m4-11v8m4-6v4',
 add:'M12 5v14M5 12h14',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',library:'M4 4v16M9 4v16m5-15 6 14',
 list:'M3 5h15M3 11h9M3 17h6m9-7v8a3 2.5 0 1 1-3-2.5h3m0-6 4 1',
 back:'M15 5 8 12l7 7',down:'M5 9l7 7 7-7',
 settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 4v6m10 4v6',
 levels:'M3 10v4m5-9v14m5-12v10m5-14v18m4-11v4',
 undo:'M9 4 3 10l6 6M3 10h11a7 7 0 0 1 7 7v2',
 redo:'M15 4l6 6-6 6M21 10H10a7 7 0 0 0-7 7v2',
 play:'M7 4 20 12 7 20z',pause:'M6 5h3v14H6zM15 5h3v14h-3z',
 prev:'M18 5 8 12l10 7zM5 5v14',next:'M6 5l10 7-10 7zM19 5v14'
};
function icon(el,key){
 const fill=['play','pause','prev','next'].includes(key)?'currentColor':'none';
 el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+fill+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>'
}
for(const el of document.querySelectorAll('[data-icon]'))icon(el,el.dataset.icon);
function updateMix(){
 $('mixName').textContent=['Original','Guitar only','No guitar'][selectedTrack];
 $('tracks').querySelectorAll('button:not(.close)').forEach((b,i)=>b.setAttribute('aria-pressed',i===selectedTrack));
 const [title,artist]=splitTitle($('lib').textContent);
 $('lib').textContent=title;
 if(artist)$('artist').textContent=artist
}
for(const dialog of document.querySelectorAll('dialog')){
 dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientY<dialog.getBoundingClientRect().top){
   if(dialog.id==='fretWheel')closeCell();else if(dialog.id!=='analysis')dialog.close()
  }})
}
$('zoom').addEventListener('change',()=>{state.seconds=$('zoom').value;persist()});
function phoneBack(){
 const dialogs=document.querySelectorAll('dialog[open]');
 const active=dialogs[dialogs.length-1];
 if(active){
  if(active.id==='fretWheel')closeCell();else if(active.id==='analysis')cancelAnalysis();else active.close()
 }else if(moving)clearNote();
 else if(d)goHome();
 else if($('find').value){$('find').value='';renderLibrary()}
 else if(page!=='home')selectPage(state.playlists.some(p=>p.id===page)?'lists':'home');
 else return false;
 return true
}
