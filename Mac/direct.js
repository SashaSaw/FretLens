// Hit-test in the same coordinate space as the pre-rendered tab canvases.
// Pointer gestures never run the transcription models.
const surface=$('view'),fretInput=$('inlineFret'),wheel=$('numberWheel');
let gesture=null,fieldTarget=null,delayedSeek=null;
const stringName=i=>['Low E','A','D','G','B','High e'][i];
function cellAt(ms,string){
 const i=indexAt(ms/1000+.0001),r=d.rows[i];
 return r&&Math.round(r.time*1000)===ms?r.frets[string]:-1
}
function tabPoint(x,y,scroll,origin,exact=false){
 const sheet=layout==='sheet',flow=layout==='flow';
 const n=sheet?Math.floor((y+scroll)/rowHeight):flow?0:activeRow;
 const rowY=sheet?n*rowHeight-scroll:0,dy=sheet?21:22;
 const line=Math.round((y-rowY-58)/dy),string=5-line;
 const start=flow?origin-span*.28:n*span;
 const raw=start+(x-padX)*span/run;
 if(x<0||x>width||y<0||y>height||n<0||n>=rowCount||raw<-.001||raw>d.duration)return null;
 if(!flow&&(x<padX-1||x>padX+run))return null;
 const first=flow?0:Math.max(0,Math.ceil(start*1000));
 const end=Math.min(Math.ceil(d.duration*1000)-1,flow?Infinity:Math.ceil((start+span)*1000)-1);
 if(first>end)return null;
 const i=indexAt(raw);
 const near=[d.rows[i],d.rows[i+1]].filter(r=>r&&r.time*1000>=first&&r.time*1000<=end+.001)
  .sort((a,b)=>Math.abs(a.time-raw)-Math.abs(b.time-raw))[0];
 const distance=near?Math.abs(near.time-raw)*run/span:Infinity;
 const step=run/span>=105?125:250;
 const rounded=exact?Math.round(raw*1000):Math.round(raw*1000/step)*step;
 const ms=distance<=11?Math.round(near.time*1000):Math.max(first,Math.min(end,rounded));
 const t=distance<=11?near.time:Math.max(0,raw);
 if(line<0||line>5||Math.abs(y-rowY-58-line*dy)>dy/2)return {time:t};
 const fret=cellAt(ms,string);
 return {time:t,ms,string,fret,x:padX+(ms/1000-start)*run/span,y:rowY+58+line*dy}
}
function locate(e){
 const r=surface.getBoundingClientRect();
 return tabPoint(e.clientX-r.left,e.clientY-r.top,surface.scrollTop??0,
   (playhead?.currentTime??v.currentTime*1000)/1000,e.altKey)
}
function sameCell(a,b){return a&&b&&a.ms===b.ms&&a.string===b.string}
function changeCell(next,cell,fret){
 const {ms,string}=cell;
 const original=sourceRows.find(r=>Math.round(r.time*1000)===ms)?.frets;
 const before=Object.hasOwn(next,ms)?next[ms]:original;
 const shape=before?before.slice():Array(6).fill(-1);
 shape[string]=fret;
 if(original?original.every((v,i)=>v===shape[i]):Math.max(...shape)<0)delete next[ms];
 else next[ms]=Math.max(...shape)<0?null:shape
}
function commitCell(cell,fret,from=null){
 if(!cell||cell.ms==null||!Number.isInteger(fret)||fret< -1||fret>22)return false;
 if(from&&(sameCell(cell,from)||cell.fret>=0))return false;
 if(!from&&cell.fret===fret)return false;
 const next={...corrections};
 if(from)changeCell(next,from,-1);
 changeCell(next,cell,fret);
 applyEdits(next);
 return true
}
function cancelTap(){
 if(delayedSeek)clearTimeout(delayedSeek.timer);
 delayedSeek=null
}
function hideTarget(){$('dropFret').hidden=true;$('dropTime').hidden=true}
function pointLabel(cell){
 return stringName(cell.string)+' · '+(cell.ms/1000).toFixed(3)+' s'
}
function preview(cell,value,blocked=false){
 if(cell?.ms==null){hideTarget();return}
 const r=surface.getBoundingClientRect(),x=r.left+cell.x,y=r.top+cell.y;
 const mark=$('dropFret'),tip=$('dropTime');
 mark.hidden=tip.hidden=false;mark.textContent=value;
 mark.style.left=x+'px';mark.style.top=y+'px';mark.classList.toggle('blocked',blocked);
 tip.textContent=blocked?'Already occupied':pointLabel(cell);
 tip.style.left=Math.max(85,Math.min(innerWidth-85,x))+'px';
 tip.style.top=(y<54?y+23:y-45)+'px'
}
function showCell(cell,touch){
 cancelTap();v.pause();fieldTarget=cell;
 preview(cell,cell.fret<0?'+':cell.fret);
 if(touch){
  $('wheelTitle').textContent=pointLabel(cell);
  $('wheelRemove').hidden=cell.fret<0;
  $('fretWheel').showModal();
  wheel.scrollTop=Math.max(0,cell.fret)*42;
  wheelReadout()
 }else{
  const r=surface.getBoundingClientRect();
  $('dropFret').hidden=true;
  fretInput.hidden=false;fretInput.value=cell.fret<0?'':String(cell.fret);
  fretInput.style.left=Math.max(22,Math.min(innerWidth-22,r.left+cell.x))+'px';
  fretInput.style.top=r.top+cell.y+'px';
  fretInput.focus({preventScroll:true});fretInput.select()
 }
}
function closeCell(value=null){
 const target=fieldTarget;fieldTarget=null;
 if($('fretWheel').open)$('fretWheel').close();
 fretInput.hidden=true;hideTarget();
 if(target&&value!==null)commitCell(target,value)
}
function finishTyping(strict){
 if(!fieldTarget||fretInput.hidden)return;
 const value=fretInput.value.trim();
 if(!value){closeCell();return}
 if(!/^\d{1,2}$/.test(value)||+value>22){
  if(!strict){closeCell();return}
  $('dropTime').textContent='Enter 0–22';fretInput.select();return
 }
 closeCell(+value)
}
fretInput.onkeydown=e=>{
 e.stopPropagation();
 if(e.key==='Escape'){e.preventDefault();closeCell()}
 if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();finishTyping(true)}
 if(e.key==='Delete'||e.key==='Backspace'&&(!fretInput.value||
     fretInput.selectionEnd-fretInput.selectionStart===fretInput.value.length)){
  e.preventDefault();closeCell(-1)
 }
};
fretInput.onblur=()=>finishTyping(false);
const wheelFret=()=>Math.min(22,Math.max(0,Math.round(wheel.scrollTop/42)));
function wheelReadout(){
 if(!fieldTarget)return;
 const f=wheelFret();
 $('wheelPitch').textContent='Fret '+f+' · '+pitch(tuning[fieldTarget.string]+f);
 for(let i=0;i<wheel.children.length;i++)wheel.children[i].classList.toggle('picked',i===f)
}
for(let f=0;f<=22;f++){
 const choice=document.createElement('button');choice.type='button';choice.textContent=f;
 choice.onclick=()=>{wheel.scrollTop=f*42;wheelReadout()};
 wheel.append(choice)
}
wheel.onscroll=wheelReadout;
$('fretWheel').oncancel=e=>{e.preventDefault();closeCell()};
function abandonGesture(){
 if(gesture)clearTimeout(gesture.hold);
 gesture=null;
 if(!fieldTarget)hideTarget()
}
function skipTo(t,resume){
 if(B!=null&&(t<A||t>=B))clearLoop();
 seek(t);if(resume&&v.paused)v.play().catch(()=>{})
}
surface.onpointerdown=e=>{
 if(e.target?.closest?.('.voicing'))return;
 if(e.isPrimary===false||e.button!==0||!d)return;
 if(fieldTarget)finishTyping(false);
 if(scrub)finishScrub(false);
 const cell=locate(e);
 if(!cell)return;
 const touch=e.pointerType==='touch'||e.pointerType==='pen';
 const twice=delayedSeek&&sameCell(delayedSeek.cell,cell);
 const resume=twice?delayedSeek.resume:!v.paused;
 cancelTap();abandonGesture();
 const g=gesture={id:e.pointerId,cell,touch,twice,resume,x:e.clientX,y:e.clientY,seek:e.shiftKey||cell.ms==null};
 if(!g.seek&&(!touch||cell.fret>=0)){
  e.preventDefault();v.pause()
 }
 surface.setPointerCapture(e.pointerId);
 if(touch&&cell.fret>=0&&!g.seek){
  g.hold=setTimeout(()=>{
   if(gesture!==g||g.drag)return;
   gesture=null;showCell(cell,true)
  },440)
 }
};
surface.onpointermove=e=>{
 const g=gesture;
 if(!g){
  if(e.target?.closest?.(".voicing")){hideTarget();return}
  if(!fieldTarget&&e.pointerType==='mouse'&&v.paused&&!scrub){
   const cell=locate(e);
   if(cell?.fret===-1)preview(cell,'+');else hideTarget()
  }
  return
 }
 if(g.id!==e.pointerId)return;
 if(!g.drag&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<(g.touch?8:4))return;
 clearTimeout(g.hold);g.drag=true;
 if(g.seek||!(g.cell.fret>=0))return;
 const target=locate(e);
 preview(target,g.cell.fret,target?.fret>=0&&!sameCell(target,g.cell))
};
surface.onpointerup=e=>{
 const g=gesture;
 if(!g||g.id!==e.pointerId)return;
 abandonGesture();
 if(g.drag){
  if(!g.seek&&g.cell.fret>=0)commitCell(locate(e),g.cell.fret,g.cell);
  return
 }
 if(g.seek){skipTo(g.cell.time,g.resume);return}
 if(g.cell.fret<0||g.twice){showCell(g.cell,g.touch);return}
 // Keep the hit under the pointer until we can distinguish a double click from a seek.
 delayedSeek={cell:g.cell,resume:g.resume,timer:setTimeout(()=>{
  delayedSeek=null;skipTo(g.cell.ms/1000,g.resume)
 },g.touch?245:320)}
};
surface.onlostpointercapture=surface.onpointercancel=e=>{if(e.pointerId===gesture?.id)abandonGesture()};
surface.onpointerleave=()=>{if(!gesture&&!fieldTarget)hideTarget()};
surface.oncontextmenu=e=>e.preventDefault();
surface.onscroll=()=>{if(!gesture&&!fieldTarget)hideTarget()};
surface.onwheel=()=>{cancelTap();abandonGesture();if(!fretInput.hidden)finishTyping(false)};
window.addEventListener('keydown',e=>{if(e.key==='Escape'){cancelTap();abandonGesture()}});
window.addEventListener('blur',()=>{cancelTap();abandonGesture()});
v.addEventListener('play',()=>{cancelTap();hideTarget()});
