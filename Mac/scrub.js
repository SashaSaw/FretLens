// One gesture drives the video, cached score and all waveform cursors.
let scrub=null;
function scrubLimit(t){
 const end=Number.isFinite(v.duration)?Math.min(v.duration,d.duration):d.duration;
 return Math.max(0,Math.min(end,t))
}
function beginScrub(el,pointer){
 if(scrub)finishScrub(false);
 scrub={el,pointer,resume:!v.paused,at:v.currentTime,raf:0,timer:0,preview:-1};
 el.classList.add('scrubbing');
 v.pause();playhead?.pause()
}
function showScrub(){
 if(!scrub)return;
 const s=scrub;
 s.raf=0;
 if(playhead)playhead.currentTime=s.at*1000;
 draw(true);
 const tip=$('scrubPosition'),rect=s.el.getBoundingClientRect();
 tip.textContent=clock(s.at)+'.'+String(Math.floor(s.at*100)%100).padStart(2,'0');
 tip.hidden=false;
 tip.style.left=Math.round(rect.left+rect.width*(s.el===$('score')?.28:s.at/d.duration))+'px';
 tip.style.top=Math.round(rect.top-30)+'px';
 // Never queue video decodes behind fast pointer events.
 if(!v.seeking&&Math.abs(s.preview-s.at)>.016){
  s.preview=s.at;
  seek(s.at)
 }
}
function queueScrub(t){
 scrub.at=scrubLimit(t);
 if(!scrub.raf)scrub.raf=requestAnimationFrame(showScrub)
}
function finishScrub(resume=true){
 const s=scrub;if(!s)return;
 scrub=null;
 clearTimeout(s.timer);if(s.raf)cancelAnimationFrame(s.raf);
 s.el.classList.remove('scrubbing');$('scrubPosition').hidden=true;
 if(B!==null&&(s.at<A||s.at>=B))clearLoop();
 seek(s.at);align();draw(true);
 if(resume&&s.resume&&s.at<scrubLimit(Infinity))v.play().catch(()=>{})
}
function bindWave(el){
 el.title=seekHint;
 function move(e){
  const rect=el.getBoundingClientRect();
  queueScrub((e.clientX-rect.left)/rect.width*d.duration)
 }
 function ours(e){return scrub?.el===el&&scrub.pointer===e.pointerId}
 el.onpointerdown=e=>{
  if(!d||e.button!==0||e.isPrimary===false)return;
  e.preventDefault();
  if(loopDrag)return;
  if(el===mixWave&&loopRange&&B===null){startLoopDrag(el,e,null);return}
  const resume=scrub?.resume??!v.paused;
  beginScrub(el,e.pointerId);scrub.resume=resume;
  el.setPointerCapture(e.pointerId);move(e)
 };
 el.onpointermove=e=>{
  if(loopDrag?.el===el)moveLoopDrag(e);
  else if(ours(e))move(e)
 };
 el.onpointerup=e=>{
  if(loopDrag?.el===el)finishLoopDrag(e);
  else if(ours(e)){move(e);finishScrub()}
 };
 el.onpointercancel=el.onlostpointercapture=e=>{
  if(loopDrag?.el===el)finishLoopDrag(e,true);
  else if(ours(e))finishScrub()
 };
 bindScroll(el)
}
function bindScroll(el){
 el.addEventListener('wheel',e=>{
  if(!d||loopDrag||e.ctrlKey||e.metaKey)return;
  if(el===$('score')&&layout==='sheet'&&Math.abs(e.deltaY)>Math.abs(e.deltaX))return;
  e.preventDefault();
  if(scrub&&scrub.pointer!==null)return;
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  if(!delta)return;
  if(!scrub)beginScrub(el,null);
  const pixels=delta*(e.deltaMode===1?16:e.deltaMode===2?el.clientWidth:1);
  const secondsPerPixel=el===$('score')?span/Math.max(1,width):.01;
  queueScrub(scrub.at+pixels*secondsPerPixel*(e.shiftKey?.2:1));
  clearTimeout(scrub.timer);scrub.timer=setTimeout(finishScrub,155)
 },{passive:false})
}
v.addEventListener('seeked',()=>{
 if(scrub&&Math.abs(scrub.at-scrub.preview)>.016)queueScrub(scrub.at)
});
window.addEventListener('blur',()=>finishScrub(false));
bindWave($('wavemix'));

bindScroll($('score'));
