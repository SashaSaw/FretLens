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
   return phoneHome()
  }
  case 'library':localStorage.setItem('library',JSON.stringify(payload.state));break;
  case 'home':phoneHome();break;
  case 'import':$('pickFile').click();break;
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
 const {data,audio}=await readPhone(await record('files',key));
 const changes=await record('corrections',key);
 for(const url of media)URL.revokeObjectURL(url);
 media=audio.map(blob=>URL.createObjectURL(blob));
 if(!state.layout)state.layout='fixed';
 $('zoom').value='3';
 load(entries,key,data,null,changes||data.edits)
}
function sync(){}
function makeMixer(){
 selectedTrack=0;
 $('phoneMix').value='0'
}
function switchAudio(n){
 const time=v.currentTime,resume=!v.paused;
 v.pause();selectedTrack=n;
 v.onloadedmetadata=()=>{seek(time);if(resume)v.play().catch(mobileError)};
 v.src=media[n];v.playbackRate=+$('speed').value
}
v.onplay=()=>$('play').textContent='Ⅱ';
v.onpause=()=>$('play').textContent='▶';
v.onerror=()=>failure('Could not play this track. Try importing the session again.');
