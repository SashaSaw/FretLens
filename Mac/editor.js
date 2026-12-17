// A null shape suppresses a detected attack. All other keys are exact milliseconds.
let importedRows=[],sourceRows=[],corrections={},undoStack=[],redoStack=[];
const rawRow=({time,frets,hand,detections,audioFrets,reviewed})=>({time,frets,hand,detections,audioFrets,reviewed});
function overlay(rows,changes){
 const map=new Map(rows.map(r=>[Math.round(r.time*1000),rawRow(r)]));
 for(const [key,frets] of Object.entries(changes)){
  if(key==='_rows')continue;
  const ms=Number(key);
  if(!frets){map.delete(ms);continue}
  const original=map.get(ms);
  map.set(ms,{...original,time:ms/1000,hand:original?.hand??null,detections:original?.detections||[],frets,edited:true})
 }
 return Array.from(map.values()).sort((a,b)=>a.time-b.time)
}
function tabText(rows){
 const lines=['Standard tuning • high e first • times in seconds','* = visual support    + = edited',''];
 for(let i=0;i<rows.length;i+=10){
  const block=rows.slice(i,i+10),line=fn=>block.map(fn).join('');
  lines.push('   '+line(r=>r.time.toFixed(3).padStart(9)));
  for(let k=5;k>=0;k--)lines.push('EADGBe'[k]+' |'+line(r=>String(r.frets[k]<0?'-':r.frets[k]).padStart(9,'-'))+'|');
  lines.push('   '+line(r=>(r.edited?'+':r.hand!=null?'*':' ').padStart(9))+'\n')
 }
 return lines.join('\n')
}
function initEdits(saved){
 importedRows=d.rows.map(rawRow);corrections=saved||{};
 sourceRows=corrections._rows||importedRows;undoStack=[];redoStack=[];
 updateHistory();
 if(Object.keys(corrections).length){d.rows=overlay(sourceRows,corrections);interpret(d.rows);return true}
 return false
}
function applyEdits(next,fromHistory=false){
 if(!phone)$('rangeResult').hidden=true;
 const scroll=surface.scrollTop;
 if(!fromHistory){undoStack.push(corrections);redoStack=[]}
 corrections=next;sourceRows=corrections._rows||importedRows;
 updateHistory();
 d.rows=overlay(sourceRows,corrections);
 interpret(d.rows);
 send('edits',{id,changes:corrections,tab:tabText(d.rows),guide:guide(d.rows)});
 $('counts').textContent=d.events.length+' detections · '+d.rows.length+' attacks';
 $('coverage').textContent=d.visual.length?d.rows.filter(r=>r.hand!=null).length+' attacks with a hand estimate':'';
 buildIndex();prepareGrips();resetScore();
 if(layout==='sheet')surface.scrollTop=scroll
}
function updateHistory(){
 $('undo').disabled=!undoStack.length;
 $('redo').disabled=!redoStack.length
}
function redoEdit(){
 if(!redoStack.length)return;
 undoStack.push(corrections);
 v.pause();applyEdits(redoStack.pop(),true)
}
function menuEdit(command){
 if(document.activeElement.matches('input,textarea')){
  if(command!=='chord')document.execCommand(command);
  return
 }
 if(!d||document.querySelector('dialog[open]'))return;
 if(command==='chord')openEditor();
 else if(command==='undo')undoEdit();
 else redoEdit()
}
function undoEdit(){
 if(!undoStack.length)return;
 redoStack.push(corrections);
 v.pause();applyEdits(undoStack.pop(),true)
}
function editorFields(){
 const t=+$('editTime').value,ms=Math.round(t*1000);
 const existing=d.rows.find(r=>Math.round(r.time*1000)===ms);
 $('editHint').textContent=existing?'Change the chord here. Clear a fret to remove that note.':'Add one note or a chord. Leave unused strings blank.';
 for(let i=0;i<6;i++){
  const field=$('fret'+i),f=existing?.frets[i];
  field.value=f>=0?f:'';field.oninput()
 }
 $('deleteAttack').disabled=!existing
}
function editAt(at){
 const t=Math.max(0,Math.min(d.duration-.001,at));
 $('editTime').value=t.toFixed(3);editorFields()
}
function openEditor(){
 finishScrub(false);v.pause();
 const at=v.currentTime;
 const near=d.rows[indexAt(at+.04)];
 $('editTime').max=(d.duration-.001).toFixed(3);
 $('frets').replaceChildren();
 for(let i=5;i>=0;i--){
  const label=element('label','editField'),field=element('input',''),note=element('span','');
  field.type='number';field.inputMode='numeric';field.min=0;field.max=22;field.placeholder='–';field.id='fret'+i;
  field.oninput=()=>note.textContent=field.value!==''&&field.validity.valid?pitch(tuning[i]+Number(field.value)):'';
  label.append(element('b','','EADGBe'[i]),field,note);$('frets').append(label)
 }
 editAt(near&&Math.abs(near.time-at)<=.04?near.time:at);
 $('editDialog').showModal()
}
function commitEdit(drop=false){
 const ms=Math.round(Number($('editTime').value)*1000);
 const frets=tuning.map((_,i)=>$('fret'+i).value===''?-1:Number($('fret'+i).value));
 if(!$('editForm').reportValidity())return;
 if(!drop&&Math.max(...frets)<0){$('editHint').textContent='Enter at least one fret or choose Remove attack.';return}
 const next={...corrections};
 const original=sourceRows.find(r=>Math.round(r.time*1000)===ms);
 if(drop&&!original||!drop&&original?.frets.every((f,i)=>frets[i]===f))delete next[ms];
 else next[ms]=drop?null:frets;
 $('editDialog').close();seek(ms/1000);applyEdits(next)
}
if($('editForm'))$('editForm').onsubmit=e=>{e.preventDefault();commitEdit()};
if($('editTime'))$('editTime').onchange=editorFields;
