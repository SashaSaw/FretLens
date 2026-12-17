// Reanalysis replaces a baseline, never the user's millisecond-keyed corrections.
let pendingReview=null,proposal=null;
const methods={
 sensitive:'Lower the detection threshold to find quieter notes. This can also pick up more noise.',
 strict:'Raise the detection threshold to filter weak notes. Quiet playing may disappear.',
 standard:'Use the original threshold. The saved guitar track is compressed, so results may differ from import.',
 positions:'Keep the original pitch detections and choose strings again without legacy hand estimates.',
 original:'Recover this session’s saved strings, frets and timing before any reanalysis.',
 export:'Choose a phone export made from this recording. Only its tab will be compared. The original detections must match.'
};
function resetReview(){
 proposal=null;
 $('changes').hidden=true;
 $('compareButton').textContent='Compare';
 $('compareButton').disabled=false;
 const mode=$('retryMode').value;
 $('methodInfo').textContent=methods[mode]+(['positions','original','export'].includes(mode)?'':' Uses the saved guitar track and audio-only fingering.');
 $('rangeTo').setCustomValidity('')
}
function reviewRange(start,end){
 $('rangeFrom').value=start.toFixed(3);
 $('rangeTo').value=end.toFixed(3);
 resetReview()
}
function openReview(){
 cancelTap();clearNote();finishScrub(false);v.pause();
 const start=Math.min(Math.floor(v.currentTime/span)*span,Math.max(0,d.duration-.001));
 if(tabRange){
  $('retryMode').value=$('rangeMode').value;
  reviewRange(tabRange.start,tabRange.end)
 }else if(B!=null)reviewRange(A,B);
 else reviewRange(start,Math.min(d.duration,start+span));
 $('review').showModal()
}
function compareRows(baseline,fresh,edits,start,end){
 const ms=r=>Math.round(r.time*1000);
 const protectedTimes=Object.keys(edits).filter(k=>k!=='_rows').map(Number);
 const eligible=r=>r.time>=start&&r.time<end&&!protectedTimes.some(t=>Math.abs(ms(r)-t)<=95);
 const old=new Map(baseline.map(r=>[ms(r),r]));
 const merged=new Map(old);
 for(const r of baseline)if(eligible(r))merged.delete(ms(r));
 for(const r of fresh)if(eligible(r))merged.set(ms(r),rawRow(r));
 const diff=[];
 for(const t of [...new Set([...old.keys(),...merged.keys()])].sort((a,b)=>a-b)){
  const before=old.get(t),after=merged.get(t);
  if(before&&after&&before.frets.every((f,i)=>f===after.frets[i])){
   merged.set(t,before);continue
  }
  diff.push({t,before,after})
 }
 return {diff,rows:Array.from(merged.values()).sort((a,b)=>a.time-b.time)}
}
function showComparison(rows){
 if(!pendingReview||pendingReview.id!==id)return;
 if(pendingReview.direct){
  const {start,end}=pendingReview.request;
  pendingReview=null;
  const {diff,rows:updated}=compareRows(sourceRows,rows,corrections,start,end);
  if(diff.length)applyEdits({...corrections,_rows:updated});
  rangeFeedback(diff.length?'Updated '+diff.length+(diff.length===1?' timestamp':' timestamps')+' · ⌘Z to undo':'No changes in this selection');
  return
 }
 if(!$('review').open)return;
 const {start,end}=pendingReview.request;
 proposal=compareRows(sourceRows,rows,corrections,start,end);
 const {diff}=proposal;
 const added=diff.filter(x=>!x.before).length,removed=diff.filter(x=>!x.after).length;
 $('totals').textContent=diff.length?added+' attacks added · '+removed+' removed · '+(diff.length-added-removed)+' changed':'No changes to the tab in this range.';
 const grid=$('difference');
 grid.replaceChildren();grid.hidden=!diff.length;
 const shape=r=>r?r.frets.map(f=>f<0?'×':f).join(' '):'—';
 for(const title of ['Time (s)','Current · E → e','Proposed · E → e'])grid.append(element('b','',title));
 for(const {t,before,after} of diff){
  grid.append(element('span','',(t/1000).toFixed(3)),element('span','',shape(before)),element('span','',shape(after)))
 }
 $('changes').hidden=false;grid.scrollTop=0;
 $('compareButton').disabled=!diff.length;
 $('compareButton').textContent='Apply changes'
}
$('reviewForm').oninput=resetReview;
$('reviewForm').onsubmit=e=>{
 e.preventDefault();
 if(proposal){
  if(!proposal.diff.length)return;
  const next={...corrections,_rows:proposal.rows};
  $('review').close();applyEdits(next);
  return
 }
 const start=+$('rangeFrom').value,end=+$('rangeTo').value,mode=$('retryMode').value;
 if(end<=start||end>d.duration+.001){
  $('rangeTo').setCustomValidity('Choose an end after the start, up to '+d.duration.toFixed(3)+' seconds.');
  $('rangeTo').reportValidity();return
 }
 pendingReview={id,request:{start,end,mode}};
 if(mode==='original')showComparison(importedRows);
 else send('preview',pendingReview)
};
$('review').onclose=()=>{pendingReview=proposal=null};

// Store seconds, not viewport coordinates. The highlight rides inside the
// cached score so scrolling and playback require no per-frame drawing.
let tabRange=null,feedbackTimer=null;
const shading=element('div','rangeShading');
function clearRange(){
 tabRange=null;shading.replaceChildren();
 $('rangeActions').hidden=true;
 $('dragHint').hidden=$('coverage').hidden=false;
 $('retry').textContent='Reanalyse…';
 $('retry').classList.remove('applyRange');
 $('rangeResult').hidden=true
}
function rangeTime(e){
 const rect=surface.getBoundingClientRect();
 const x=e.clientX-rect.left,y=e.clientY-rect.top;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 let seconds;
 if(layout==='flow'){
  const origin=(playhead?.currentTime??v.currentTime*1000)/1000;
  seconds=origin+(clamp(x,0,width)/width-.28)*span
 }else{
  const row=layout==='sheet'?clamp(Math.floor((surface.scrollTop+y)/rowHeight),0,rowCount-1):activeRow;
  seconds=(row+clamp((x-padX)/run,0,1))*span
 }
 return Math.round(clamp(seconds,0,d.duration)*1000)/1000
}
function dragRange(g,e,done=false){
 if(!done)surface.style.cursor='col-resize';
 const end=rangeTime(e);
 if(g.anchor===end)clearRange();
 else{
  tabRange={start:Math.min(g.anchor,end),end:Math.max(g.anchor,end)};
  paintRange()
 }
 if(done||layout!=='sheet')return;
 if(g.scrollFrame)cancelAnimationFrame(g.scrollFrame);
 const r=surface.getBoundingClientRect();
 const delta=e.clientY<r.top+15?-10:e.clientY>r.bottom-15?10:0;
 if(delta)g.scrollFrame=requestAnimationFrame(()=>{
  if(gesture!==g)return;
  const prev=surface.scrollTop;
  surface.scrollTop+=delta;
  if(surface.scrollTop!==prev)dragRange(g,e)
 })
}
function paintRange(){
 const {start,end}=tabRange,sheet=layout==='sheet',flow=layout==='flow';
 const first=flow?0:Math.floor(start/span),last=flow?0:Math.ceil(end/span)-1;
 const pieces=[];
 for(let n=first;n<=last;n++){
  const begin=flow?start:Math.max(start,n*span);
  const stop=flow?end:Math.min(end,(n+1)*span);
  const left=(sheet?0:n*width)+padX+(begin-n*span)*run/span;
  const band=element('div','rangeBand');
  band.style.cssText='left:'+left+'px;top:'+(sheet?n*rowHeight:0)+'px;width:'+((stop-begin)*run/span)+'px;height:'+rowHeight+'px';
  pieces.push(band)
 }
 shading.replaceChildren(...pieces);
 if(shading.parentNode!==$('tiles'))$('tiles').append(shading);
 $('dragHint').hidden=$('coverage').hidden=true;
 $('rangeLabel').textContent=start.toFixed(3)+' – '+end.toFixed(3)+' s';
 $('rangeActions').hidden=false;
 $('retry').textContent='Reanalyse selection';
 $('retry').classList.add('applyRange')
}
function retryTab(){
 if(!tabRange)return openReview();
 cancelTap();finishScrub(false);v.pause();
 pendingReview={id,direct:true,request:{...tabRange,mode:$('rangeMode').value}};
 send('preview',pendingReview)
}
function rangeFeedback(message){
 const notice=$('rangeResult');
 notice.textContent=message;notice.hidden=false;
 clearTimeout(feedbackTimer);
 feedbackTimer=setTimeout(()=>notice.hidden=true,3000)
}
