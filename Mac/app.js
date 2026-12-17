const $=id=>document.getElementById(id),v=$('video'),send=(op,obj={})=>window.webkit.messageHandlers.studio.postMessage({op,...obj});
const mint='#79e4bd',gold='#ffc082',dim='#a8b1b9',white='#eef4f5';
@MIX@
let d,id,idx=-2,start=0,span=9,A=null,B=null,points=[],last=-1;
function busy(s){
 if(!s){$('progress').close();return}
 v.pause();$('stage').textContent=s;if(!$('progress').open)$('progress').showModal()
}
function failure(s){$('problem').textContent=s;$('error').showModal()}
function empty(){$('workspace').hidden=true}
function load(list,folder,data,cache,saved){
 $('home').hidden=true;document.querySelector('main').hidden=false;
 window.scrollTo(0,0);
 finishScrub(false);$('workspace').hidden=false;v.pause();d=data;id=folder;idx=-2;last=-1;
 $('lib').replaceChildren(...list.map(x=>new Option(x.title,x.id,false,x.id===id)));
 if(initEdits(saved)){send("edits",{id,changes:corrections,tab:tabText(d.rows),guide:guide(d.rows)})}
 else if(cache){d.rows=cache.rows}
 else{interpret(d.rows);send('cache',{id,data:JSON.stringify({rows:d.rows})})}
 send('guide',{text:guide(d.rows)});
 $('frame').width=1;
 onSongOpened(id);
 v.src=id+'/video.mp4';v.playbackRate=+$('speed').value;
 makeMixer();clearLoop();buildIndex();prepareGrips();
 $('duration').textContent='/ '+clock(d.duration);
 $('counts').textContent=d.events.length+' detections · '+d.rows.length+' attacks';
 $('coverage').textContent=d.visual.length?d.rows.filter(r=>r.hand!=null).length+' attacks with a hand estimate':'No hand calibration yet';
 if(!d.rows.length)failure('No guitar notes passed the detection threshold. You can still listen to the stems and inspect video motion.');
 setLayout(state.layout||'flow',false)
}
function toggle(){if(scrub){finishScrub(false);return}if(v.paused)v.play().catch(()=>{});else v.pause()}
function seek(t){v.currentTime=scrubLimit(t);last=-1}
function step(n){v.pause();const at=d.rows[Math.min(d.rows.length-1,Math.max(0,idx+n))];if(at)seek(at.time)}
function clearLoop(){A=B=null;$('loop').textContent='Loop A'}
function loop(){if(A==null){A=v.currentTime;$('loop').textContent='Set B'}else if(B==null&&v.currentTime>A+.1){B=v.currentTime;seek(A);$('loop').textContent='Clear';v.play()}else clearLoop()}
document.onkeydown=e=>{
 if(!$('home').hidden||!d||document.querySelector('dialog[open]')||e.target.tagName==='INPUT')return;
 if(e.key==='Escape'&&layout==='sheet'){setLayout('flow');return}
 if(e.code==='Space'){e.preventDefault();toggle()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
};
function ctx(id){
 const el=$(id),w=el.clientWidth,h=el.clientHeight,r=devicePixelRatio;
 if(el.width!==Math.round(w*r)||el.height!==Math.round(h*r)){el.width=Math.round(w*r);el.height=Math.round(h*r)}
 let c=el.getContext('2d');c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,w,h);
 c.textBaseline='middle';c.textAlign='center';c.font='11px -apple-system';return [c,w,h]
}
function box(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function text(c,s,x,y,color=dim){c.fillStyle=color;c.fillText(s,x,y)}
function dot(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
let grips=[],boardContext;
const fields=['kind','chord','notes','digits','context'];
function prepareGrips(){
 const lookup=new Map();
 grips=[null,...d.rows].map(r=>{
  const key=JSON.stringify([r?.frets,r?.grip,r?.near?.grip,r?.reviewed,r?.edited]);
  if(!lookup.has(key)){
   const image=document.createElement('canvas');
   image.width=600;image.height=308;
   const c=image.getContext('2d');c.scale(2,2);c.textBaseline='middle';c.textAlign='center';c.font='11px -apple-system';
   const labels=Object.fromEntries(fields.map(k=>[k,{textContent:''}]));
   renderGrip(r,c,300,154,k=>labels[k]);
   lookup.set(key,{image,labels})
  }
  return lookup.get(key)
 });
 const board=$('board');board.width=600;board.height=308;boardContext=board.getContext('2d')
}
function grip(i){
 const g=grips[i+1];
 for(const key of fields)$(key).textContent=g.labels[key].textContent;
 boardContext.clearRect(0,0,600,308);boardContext.drawImage(g.image,0,0)
}
function renderGrip(r,c,w,h,$){
 $('kind').textContent=r?.edited?'Edited':r?.reviewed?'Reviewed intro':r?.ringing?'Includes sustain':'At attack';
 if(!r){
  $('chord').textContent=d.rows.length?'Ready to play':'No notes';
  $('notes').textContent=d.rows.length?'Next attack at '+d.rows[0].time+' s':'';
  $('digits').textContent='1 index · 2 middle · 3 ring · 4 little';
  $('context').textContent='Use the arrow keys to step through the tab.';return
 }
 const q=r.near||r,frets=q.grip,s=q.suggestion;
 $('chord').textContent=q.chord||(r.pitches.length===1?pitch(r.pitches[0]):'Partial shape');
 $('kind').textContent=r.near?'Nearby shape':$('kind').textContent;
 $('notes').textContent='Played  '+r.pitches.map(pitch).join('  ');
 const positive=frets.filter(v=>v>0),first=positive.length?Math.max(1,Math.min(...positive)-1):1;
 const total=Math.max(6,Math.max(...positive)-first+1),left=35,gap=(w-left-4)/total,dy=(h-44)/5;
 const X=f=>left+(f-first+.5)*gap,Y=i=>h-13-i*dy;
 c.font='11px ui-monospace,monospace';
 for(let j=0;j<=total;j++){
  const x=left+j*gap;box(c,x,Y(5),1.6,dy*5,'#666d79');
  if(j<total)text(c,first+j,x+gap/2,10,[3,5,7,9,12,15,17,19,21].includes(first+j)?mint:dim)
 }
 for(let i=0;i<6;i++){
  box(c,left,Y(i),gap*total,1+(5-i)*.17,'#838792');text(c,'EADGBe'[i],6,Y(i),white);
  if(frets[i]<=0)text(c,frets[i]<0?'×':'O',24,Y(i),frets[i]<0?dim:mint)
 }
 for(const [finger,i,j] of s?.bars||[])box(c,X(frets[i])-5,Y(j),10,Y(i)-Y(j),'#589e89');
 c.font='bold 12px -apple-system';
 frets.forEach((f,i)=>{
  if(f<1)return;
  dot(c,X(f),Y(i),Math.min(10,dy*.48),r.frets[i]===f?gold:mint);
  text(c,s?.digits[i]||'?',X(f),Y(i),'#13171a')
 });
 $('digits').textContent='1 index · 2 middle · 3 ring · 4 little'+(s?.bars.length?' · Barre '+s.bars.map(b=>b[0]).join(', '):'');
 $('context').textContent=(!s?'Try another voicing. ':r.near?'Mint notes belong to a nearby grip. ':r.ringing?'Mint notes may still be ringing. ':'')+'Low → high   '+frets.map(f=>f<0?'×':f).join('  ')
}
@SCRUB@
@SCORE@
function paintFrame(){
 if(v.readyState<2||!v.videoWidth)return;
 const el=$('frame');
 if(el.width!==v.videoWidth||el.height!==v.videoHeight){el.width=v.videoWidth;el.height=v.videoHeight}
 el.getContext('2d').drawImage(v,0,0)
}
v.onloadeddata=paintFrame;
v.onseeked=()=>{paintFrame();sync()};
v.addEventListener('playing',()=>{$('frame').hidden=true});
v.addEventListener('pause',()=>{paintFrame();$('frame').hidden=false});
function animate(){requestAnimationFrame(animate);if(d&&!v.paused)draw()}
v.addEventListener('seeked',()=>draw(true));v.addEventListener('pause',()=>draw(true));
function calibrate(){
 v.pause();if(!v.videoWidth)return failure('Wait for the video to load.');
 $('setup').showModal();resetPoints()
}
function resetPoints(){points=[];photo()}
function photo(){
 const c=$('photo');c.width=v.videoWidth;c.height=v.videoHeight;
 let g=c.getContext('2d');g.drawImage(v,0,0,c.width,c.height);
 points.forEach(([x,y],i)=>{dot(g,x*c.width,y*c.height,7,i===3?gold:mint);dot(g,x*c.width,y*c.height,2,'#151515')});
 $('instruction').textContent=['1 · Body detail','2 · Lower fret','3 · Higher fret','4 · Finger colour','Ready'][points.length];
 $('track').disabled=points.length!==4
}
$('photo').onclick=e=>{if(points.length<4){points.push([e.offsetX/e.target.clientWidth,e.offsetY/e.target.clientHeight]);photo()}};
function applyTrack(){
 const frets=[+$('low').value,+$('high').value];
 if(frets[0]>=frets[1]||frets[0]<0||frets[1]>24||!frets.every(Number.isInteger))return failure('Enter two ascending fret numbers from 0 to 24.');
 $('setup').close();send('track',{time:v.currentTime,points,frets})
}
@LIBRARY@
@EDITOR@
@DIRECT@
animate();send('ready')
