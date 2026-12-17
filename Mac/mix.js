const labels={guitar:'Guitar',vocals:'Vocals',bass:'Bass',drums:'Drums',piano:'Piano',other:'Other'};
const colors={guitar:'#ffbe85',vocals:'#a59afa',bass:'#64d7c5',drums:'#7db7fa',piano:'#ed95bb',other:'#b5ca84',mix:'#8ae2cc'};
let tracks=[],levels={},muted=new Set(),mode='original',only='',lastSync=-1;
function sounding(k){return only?k===only:!muted.has(k)}
function sync(){
 if(!d)return;
 const playing=mode!=='original'&&!v.paused&&!v.seeking&&v.readyState>=2&&!v.ended;
 v.muted=mode!=='original';
 send('mix',{sent:Date.now()/1000,at:v.currentTime,rate:v.playbackRate,playing,
  levels:Object.fromEntries(tracks.map(k=>[k,sounding(k)?levels[k]:0]))});
 lastSync=v.currentTime
}
function mixError(){v.pause();preset('original',false);failure('Unable to start the mixer. The original soundtrack is selected.')}
function updateMix(play=false){
 for(let k of tracks){
  $('lane'+k).classList.toggle('quiet',mode!=='original'&&!sounding(k));
  $('mute'+k).classList.toggle('muted',muted.has(k));
  $('mute'+k).setAttribute('aria-pressed',muted.has(k));
  $('solo'+k).classList.toggle('solo',only===k);
  $('solo'+k).setAttribute('aria-pressed',only===k);
 }
 for(const k of ['original','minus','all'])$(k).classList.toggle('chosen',mode===k&&!only);
 $('mixState').textContent=only?labels[only]+' solo':mode==='original'?'Original audio':tracks.filter(k=>sounding(k)&&levels[k]>0).length+' of '+tracks.length+' tracks';
 sync();last=-1;
 if(play&&v.paused)v.play().catch(()=>{});
}
function preset(key,play=true){
 only='';mode=key;muted.clear();
 if(key==='minus')muted.add(tracks.includes('guitar')?'guitar':'other');
 for(let k of tracks){levels[k]=1;$('level'+k).value=100}
 updateMix(play)
}
function mute(k){
 only='';mode='custom';
 if(muted.has(k))muted.delete(k);else muted.add(k);
 updateMix(true)
}
function soloTrack(k){
 only=only===k?'':k;
 if(mode==='original')mode='all';
 updateMix(true)
}
function makeMixer(){
 $('waves').replaceChildren();tracks=Object.keys(labels).filter(k=>d.waves[k]);
 $('minus').textContent=tracks.includes('guitar')?'No guitar':'No backing';
 for(const k of tracks){
  const lane=document.createElement('div');lane.id='lane'+k;lane.className='lane';lane.style.setProperty('--tint',colors[k]);
  lane.innerHTML='<button class="trackName" title="Solo this track"></button><canvas></canvas><input type="range" min="0" max="100" value="100"><button class="switch">M</button><button class="switch">S</button>';
  const [name,wave,gain,m,s]=lane.children;
  name.textContent=labels[k];name.onclick=()=>soloTrack(k);
  wave.id='wave'+k;bindWave(wave);
  m.id='mute'+k;m.title='Mute '+labels[k];m.onclick=()=>mute(k);
  s.id='solo'+k;s.title='Solo '+labels[k];s.onclick=()=>soloTrack(k);
  gain.id='level'+k;gain.setAttribute('aria-label',labels[k]+' level');
  gain.oninput=()=>{mode='custom';levels[k]=+gain.value/100;gain.title=gain.value+'%';updateMix()};
  const box=document.createElement('div');box.className='wavebox';wave.replaceWith(box);box.append(wave);
  const mark=document.createElement('i');mark.className='needle';box.append(mark);
  $('waves').append(lane)
 }
 preset('original',false)
}
v.onplaying=sync;v.onwaiting=()=>send('mix',{playing:false,levels:{},at:v.currentTime,rate:v.playbackRate});
v.onseeking=()=>send('mix',{playing:false,levels:{},at:v.currentTime,rate:v.playbackRate});
v.onplay=()=>$('play').textContent='Ⅱ';v.onpause=()=>{sync();$('play').textContent='▶'};
v.onerror=()=>failure('Could not load the session video. Check the session folder.');
