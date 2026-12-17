// While dragging, the highlighted range previews the next playback boundaries.
let loopRange=null,loopDrag=null;
const mixWave=$('wavemix'),loopWave=$('loopWave');
const seekHint='Drag to seek · Scroll with two fingers for fine control';
function loopTime(t){
 const ticks=Math.round(t*100);
 return clock(ticks/100)+'.'+String(ticks%100).padStart(2,'0')
}
function drawLoop(){
 loopWave.classList.toggle('hasLoop',!!loopRange);
 $('loopRegion').hidden=!loopRange;
 $('loop').textContent=loopRange?'Clear':'Loop';
 $('loop').title=loopRange?'Stop looping':'Repeat the selection or one tab window';
 $('loop').setAttribute('aria-pressed',!!loopRange);
 mixWave.title=loopRange?'Drag to replace the loop · Click to seek':seekHint;
 if(!loopRange)return;
 const {a,b}=loopRange;
 const left=a/d.duration*100,right=b/d.duration*100;
 $('loopColour').style.clipPath='inset(0 '+(100-right)+'% 0 '+left+'%)';
 $('loopA').style.left=left+'%';$('loopB').style.left=right+'%';
 for(const [el,t] of [[$('loopA'),a],[$('loopB'),b]]){
  el.setAttribute('aria-valuemin',el===$('loopA')?0:a);
  el.setAttribute('aria-valuemax',el===$('loopA')?b:scrubLimit(Infinity));
  el.setAttribute('aria-valuenow',t);
  el.setAttribute('aria-valuetext',loopTime(t))
 }
 $('loopTimes').textContent='A '+loopTime(a)+'  –  B '+loopTime(b);
}
function clearLoop(){
 clearTimeout(boundaryTimer);
 loopRange=loopDrag=A=B=null;
 drawLoop()
}
function loop(){
 if(!d||loopDrag)return;
 if(B!==null){clearLoop();return}
 if(scrub)finishScrub(false);
 cancelTap();
 const end=scrubLimit(Infinity);
 const selected=!phone&&tabRange;
 if(selected&&Math.min(selected.end,end)-selected.start>=.1){
  loopRange={a:selected.start,b:Math.min(selected.end,end)}
 }else{
  const a=Math.max(0,Math.min(v.currentTime,end-span));
  loopRange={a,b:Math.min(end,a+span)}
 }
 activateLoop(true)
}
function activateLoop(play){
 A=loopRange.a;B=loopRange.b;
 drawLoop();
 seek(A);
 if(play)v.play().catch(()=>{})
}
function markLoopEnd(){
 const t=scrubLimit(v.currentTime);
 if(!loopRange||t-loopRange.a<.1){
  $('loopTimes').textContent='Play past A to set B';return
 }
 loopRange.b=t;activateLoop(true)
}
function adjustLoop(edge,time){
 const end=scrubLimit(Infinity),min=Math.min(.1,end);
 if(edge==='a')loopRange.a=Math.max(0,Math.min(time,loopRange.b-min));
 else loopRange.b=Math.min(end,Math.max(time,loopRange.a+min));
}
function startLoopDrag(el,e,edge){
 if(!loopRange||loopDrag||e.button!==0||e.isPrimary===false)return;
 e.preventDefault();
 if(scrub)finishScrub(false);
 if(!loopRange)return;
 const rect=mixWave.getBoundingClientRect();
 const anchor=scrubLimit((e.clientX-rect.left)/rect.width*d.duration);
 loopDrag={el,edge,anchor,x:e.clientX,scale:d.duration/rect.width,pointer:e.pointerId,
  saved:{...loopRange},resume:!v.paused,changed:false};
 el.setPointerCapture(e.pointerId);
 v.pause();drawLoop()
}
function moveLoopDrag(e){
 const g=loopDrag;
 if(!g||g.pointer!==e.pointerId)return;
 const dx=e.clientX-g.x;
 if(!g.changed&&Math.abs(dx)<2)return;
 g.changed=true;
 if(g.edge)adjustLoop(g.edge,g.saved[g.edge]+dx*g.scale*(e.shiftKey?.1:1));
 else{
  const end=scrubLimit(g.anchor+dx*g.scale);
  loopRange={a:Math.min(g.anchor,end),b:Math.max(g.anchor,end)}
 }
 drawLoop()
}
function finishLoopDrag(e,cancel=false){
 const g=loopDrag;
 if(!g||e&&g.pointer!==e.pointerId)return;
 if(!cancel)moveLoopDrag(e);
 loopDrag=null;
 if(cancel||!g.changed||loopRange.b-loopRange.a<.0999){
  loopRange=g.saved;drawLoop();
  if(!cancel&&!g.changed&&!g.edge)skipTo(g.anchor,false);
  if(g.resume)v.play().catch(()=>{});
  return
 }
 activateLoop(!g.edge||g.resume)
}
for(const edge of ['a','b']){
 const el=$(edge==='a'?'loopA':'loopB');
 el.onpointerdown=e=>startLoopDrag(el,e,edge);
 el.onpointermove=moveLoopDrag;
 el.onpointerup=e=>finishLoopDrag(e);
 el.onlostpointercapture=el.onpointercancel=e=>finishLoopDrag(e,true);
 el.onkeydown=e=>{
  if(loopDrag||!loopRange||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  adjustLoop(edge,loopRange[edge]+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.01:.05));
  if(B!==null){
   A=loopRange.a;B=loopRange.b;
   if(v.currentTime<A||v.currentTime>=B)seek(A)
  }
  drawLoop();scheduleBoundary()
 }
}
window.addEventListener('blur',()=>finishLoopDrag(null,true));
v.addEventListener('ended',()=>{
 if(B!==null&&!scrub&&!loopDrag){seek(A);v.play().catch(()=>{})}
});

// WebKit can suspend animation frames while audio continues in the background.
let boundaryTimer=null;
function checkLoopBoundary(){
 if(B===null||scrub||loopDrag||v.seeking||v.ended||v.currentTime<B)return false;
 seek(A);return true
}
function scheduleBoundary(){
 clearTimeout(boundaryTimer);
 if(B===null||scrub||loopDrag||v.paused||v.seeking||v.ended||!v.playbackRate)return;
 if(checkLoopBoundary())return;
 boundaryTimer=setTimeout(scheduleBoundary,Math.max(12,(B-v.currentTime)*1000/v.playbackRate))
}
for(const event of ['playing','pause','seeked','ratechange','timeupdate'])
 v.addEventListener(event,scheduleBoundary);
