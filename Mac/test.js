const fs=require('fs'),vm=require('vm'),assert=require('assert');
const code=fs.readFileSync('FretLens.app/Contents/Resources/studio.html','utf8').split('<script>')[1].split('</script>')[0];
let calls=0;
const context=new Proxy({},{get:()=>()=>{calls++}});
function el(){
 return {style:{},clientWidth:780,clientHeight:230,hidden:false,children:[],append(){},classList:{toggle(){},remove(){},add(){}},addEventListener(){},replaceChildren(){},setAttribute(){},getContext(){return context},animate(){return {pause(){},play(){},cancel(){}}},pause(){},paused:true,currentTime:0,nextElementSibling:{style:{}},value:'6'}
}
const elements={},messages=[];
const env={console,clearTimeout(){},setTimeout(){},Option:class{},requestAnimationFrame(){},ResizeObserver:class{observe(){}},document:{body:el(),getElementById(id){return elements[id]??=el()},createElement:el,querySelector:el},window:{scrollTo(){},addEventListener(){},webkit:{messageHandlers:{studio:{postMessage(o){messages.push(o)}}}}},devicePixelRatio:2,assert};
vm.createContext(env);
vm.runInContext(code,env);
const rows=Array.from({length:385},(_,i)=>({
 time:i*.5,frets:i%2?[8,-1,9,9,8,-1]:[-1,-1,-1,-1,8,-1],
 hand:i%3?8:null,detections:[[i*.5,67,.85,i*.5+.3]]
}));
env.session={duration:197,rows,waves:{mix:[50,20,70]},motion:[],visual:[],events:rows.flatMap(r=>r.detections)};
vm.runInContext("makeMixer=()=>{};load([], 'demo',session,null)",env);
env.cached=JSON.parse(messages.find(m=>m.op==='cache').data);
vm.runInContext("globalThis.interpreter=interpret;interpret=()=>{throw Error('Unexpected recomputation')};load([], 'demo',session,cached)",env);
vm.runInContext(`
v.pause=()=>{v.paused=true};
setLayout('fixed');
assert.equal(rowAt(5.999),0);assert.equal(rowAt(6),1);
v.currentTime=6.12;draw(true);assert.equal(activeRow,1);
assert.equal($('tiles').style.transform,'translate3d(-780px,0,0)');
setLayout('sheet');
assert.equal(tiles.size,Math.ceil(d.duration/span));
v.currentTime=49;draw(true);assert.equal(activeRow,8);
assert.equal($('cursor').style.top,8*rowHeight+'px');
const corrected=overlay(d.rows,{250:[-1,-1,-1,-1,5,3],500:null});
assert.equal(corrected.length,d.rows.length);assert.equal(corrected[1].time,.25);
assert(corrected[1].edited);assert.equal(d.rows[1].time,.5);
assert(tabText(corrected).includes('0.250'));
v.currentTime=0;setLayout('flow')
`,env);
console.log('Fixed boundaries, page wrapping, note insertion, deletion and export OK');
vm.runInContext(`
interpret=globalThis.interpreter;
const flowPoint=tabPoint(width*.28+run*.25/span,58,0,0);
assert.equal(flowPoint.ms,250);
assert.equal(flowPoint.string,5);
assert.equal(flowPoint.fret,-1);
setLayout('fixed');
const detected=tabPoint(padX+run*.5/span,58+5*22,0,0);
assert.equal(detected.fret,8);
selectNote(detected);
noteKey({key:'Backspace',preventDefault(){}});
assert.equal(cellAt(500,0),-1);
assert.equal(cellAt(500,2),9);
undoEdit();assert.equal(cellAt(500,0),8);
selectNote(detected);beginMove();
placeNote(tabPoint(padX+run*.5/span,58+3*22,0,0));
assert(moving);assert.equal(cellAt(500,0),8);
placeNote(tabPoint(padX+run*.75/span,58+4*22,0,0));
assert(!moving);assert.equal(cellAt(500,0),-1);assert.equal(cellAt(750,1),8);
undoEdit();assert.equal(cellAt(500,0),8);assert.equal(cellAt(750,1),-1);
commitCell({ms:530,string:1,fret:-1},7);
assert.equal(tabPoint(padX+run*.53/span,58+5*22,0,0).ms,500);
assert.equal(tabPoint(padX+run*.5/span,58+4*22,0,0).ms,530);
undoEdit();
const insert=tabPoint(padX+run*.267/span,80,0,0);
assert.equal(insert.ms,250);assert.equal(insert.string,4);
assert(commitCell(insert,12));assert.equal(cellAt(250,4),12);
const source=tabPoint(padX+run*.26/span,80,0,0);
const target=tabPoint(padX+run*.505/span,58,0,0);
assert.equal(target.ms,500);assert.equal(target.string,5);
assert(commitCell(target,12,source));assert.equal(cellAt(250,4),-1);assert.equal(cellAt(500,5),12);
assert.equal(cellAt(500,4),8);
const occupied=tabPoint(padX+run*.5/span,80,0,0);
assert(!commitCell(occupied,12,target));
undoEdit();assert.equal(cellAt(500,5),-1);assert.equal(cellAt(250,4),12);
redoEdit();assert.equal(cellAt(500,5),12);assert($('redo').disabled);
undoEdit();undoEdit();assert.equal(cellAt(250,4),-1);
setLayout('sheet');
const sheetCell=tabPoint(padX+run*.5/span,58+21*5,2*rowHeight,0);
assert.equal(sheetCell.ms,12500);assert.equal(sheetCell.string,0);
assert.equal(sheetCell.fret,8);
assert(commitCell(sheetCell,10));assert($('redo').disabled);assert.equal(cellAt(12500,0),10);
assert(commitCell({...sheetCell,fret:10},-1));assert.equal(cellAt(12500,0),-1);
undoEdit();undoEdit();assert.equal(cellAt(12500,0),8);
assert(!commitCell(sheetCell,23));
setLayout('flow');
`,env);
console.log('Inline grid, chord snapping, drag, conflict, undo and all three layouts OK');
vm.runInContext(`
const savedRows=d.rows;
const variants=[[3,2,0,0,0,3],[3,5,5,4,3,3]];
const rowsForTest=variants.map((frets,i)=>({time:i*3,frets,detections:[]}));
interpret(rowsForTest);
assert.equal(rowsForTest[0].chord,rowsForTest[1].chord);
d.rows=rowsForTest;prepareGrips();
assert.notEqual(grips[1].image,grips[2].image);
assert(grips[1].labels.context.textContent.includes('3  2  0  0  0  3'));
assert(grips[2].labels.context.textContent.includes('3  5  5  4  3  3'));
d.rows=savedRows;prepareGrips();
`,env);
console.log('Same chord name retains distinct performance grips');
vm.runInContext(`
const example=sourceRows.slice(0,6);
const fresh=[{...example[1],frets:[3,-1,-1,-1,-1,-1]},
             {...example[2],time:1.012},{...example[3],time:1.6}];
const plan=compareRows(example,fresh,{1000:null},.5,2);
assert.deepEqual(plan.rows.map(r=>r.time),[0,.5,1,1.6,2,2.5]);
assert.equal(plan.diff.length,3);
const priorRows=sourceRows;
applyEdits({_rows:plan.rows,1000:null});
assert.equal(cellAt(500,0),3);assert.equal(cellAt(1000,4),-1);
undoEdit();assert.equal(sourceRows.length,priorRows.length);
redoEdit();assert.equal(cellAt(500,0),3);
undoEdit();
`,env);
console.log('Range boundaries, protected corrections and reanalysis undo/redo OK');
vm.runInContext(`
surface.setPointerCapture=()=>{};
surface.getBoundingClientRect=()=>({left:0,top:0,bottom:height});
surface.scrollTop=0;
$('rangeMode').value='standard';
for(const mode of ['fixed','flow','sheet']){
 v.currentTime=6;setLayout(mode);
 const eventAt=(f,row=0)=>({pointerId:1,pointerType:'mouse',button:0,preventDefault(){},
   clientX:padX+run*f,clientY:row*rowHeight+14});
 const a=eventAt(.75,mode==='sheet'?1:0),b=eventAt(.25);
 surface.onpointerdown(a);surface.onpointermove(b);surface.onpointerup(b);
 assert.deepEqual(tabRange,mode==='sheet'?{start:7.5,end:16.5}:mode==='flow'?{start:5.82,end:8.82}:{start:7.5,end:10.5});
 const beforeRange=JSON.stringify(sourceRows),depth=undoStack.length;
 retryTab();
 const {start,end}=pendingReview.request;
 assert.equal(start,tabRange.start);assert.equal(end,tabRange.end);
 showComparison([]);
 assert.equal(undoStack.length,depth+1);
 assert(!sourceRows.some(r=>r.time>=start&&r.time<end));
 const afterRange=JSON.stringify(sourceRows);
 undoEdit();assert.equal(JSON.stringify(sourceRows),beforeRange);
 redoEdit();assert.equal(JSON.stringify(sourceRows),afterRange);
 retryTab();showComparison([]);assert.equal(undoStack.length,depth+1);
 undoEdit();clearRange()
}
setLayout('flow');
`,env);
console.log('Reverse selection, wrapped ranges, direct reanalysis, undo/redo and unchanged results OK');
const before=calls;
vm.runInContext(`
for(const name of ['renderGrip','describe','indexAt','tile','waveforms','interpret','buildIndex','prepareGrips','harmony','fingering']){
 eval(name+'=()=>{throw Error("computed during playback: '+name+'")}')
}
v.paused=false;
for(let i=0;i<d.duration*120;i++){v.currentTime=i/120;draw()}
assert.equal(idx,d.rows.length-1)
`,env);
console.log('Cached playback OK',env.session.rows.length,'attacks, canvas clears and copies:',calls-before);
vm.runInContext(`
let scheduled,finishTimer;
globalThis.requestAnimationFrame=f=>{scheduled=f;return 1};
globalThis.cancelAnimationFrame=()=>{};
globalThis.setTimeout=f=>{finishTimer=f;return 1};
globalThis.clearTimeout=()=>{};
const testWave={classList:{add(){},remove(){}},addEventListener(k,fn){this[k]=fn},
 setPointerCapture(){},getBoundingClientRect(){return {left:100,width:500,top:55}}};
bindWave(testWave);
const pointer=clientX=>({clientX,pointerId:42,button:0,preventDefault(){}});
v.pause=()=>v.paused=true;v.play=()=>{v.paused=false;return Promise.resolve()};
v.paused=false;mode='minus';muted.add('guitar');
testWave.onpointerdown(pointer(250));testWave.onpointermove(pointer(350));scheduled();
assert(v.paused);assert.equal(v.currentTime,d.duration/2);
assert.equal(playhead.currentTime,d.duration*500);
testWave.onpointerup(pointer(475));assert(!v.paused);assert.equal(v.currentTime,.75*d.duration);
const initial=v.currentTime;
const scroll=(deltaX,deltaY,shiftKey=false)=>testWave.wheel({deltaX,deltaY,shiftKey,preventDefault(){}});
scroll(90,10);scroll(0,-20);scroll(50,0,true);scheduled();finishTimer();
assert(Math.abs(v.currentTime-initial-.8)<.00001);assert(!v.paused);
v.pause();scroll(0,-1e6);finishTimer();assert.equal(v.currentTime,0);assert(v.paused);
testWave.onpointerdown(pointer(130));testWave.onpointerup(pointer(700));
assert.equal(v.currentTime,d.duration);assert(v.paused);
assert.equal(mode,'minus');assert(muted.has('guitar'));
`,env);
console.log('Waveform drag, horizontal and vertical scroll, fine scroll, bounds, transport and mix OK');

vm.runInContext(`
const score=$('score');
score.addEventListener=testWave.addEventListener;
score.getBoundingClientRect=testWave.getBoundingClientRect;
score.classList=testWave.classList;
bindScroll(score);
v.currentTime=30;
score.wheel({deltaX:width/2,deltaY:0,preventDefault(){}});
scheduled();finishTimer();
assert.equal(v.currentTime,30+span/2);
assert(v.paused);
`,env);
console.log('Tab scrolling respects the current zoom');
vm.runInContext(`
const prior=d.rows.length;
const restore=sourceRows[1].frets;
let changes={250:[-1,-1,-1,-1,5,3],500:null};
assert.equal(overlay(sourceRows,changes).length,prior);
assert.deepEqual(overlay(sourceRows,{})[1].frets,restore)
`,env);

vm.runInContext(`
const leftHandle=$('loopA'),rightHandle=$('loopB');
for(const el of [mixWave,leftHandle,rightHandle])el.setPointerCapture=()=>{};
mixWave.getBoundingClientRect=()=>({left:10,width:1970});
v.duration=d.duration;v.currentTime=22;span=6;
v.pause();loop();assert.deepEqual(loopRange,{a:22,b:28});
assert.equal(A,22);assert.equal(B,28);assert(!v.paused);
v.currentTime=28;draw(true);assert.equal(v.currentTime,22);
loop();v.pause();tabRange={start:12.25,end:14.5};loop();
assert.equal(v.currentTime,12.25);assert(!v.paused);
v.currentTime=14.5;draw(true);assert.equal(v.currentTime,12.25);
clearRange();loop();v.currentTime=22;
span=12;loop();assert.deepEqual(loopRange,{a:22,b:34});
assert.equal($('loopRegion').hidden,false);
mixWave.onpointerdown(pointer(510));mixWave.onpointermove(pointer(410));
assert.deepEqual(loopRange,{a:40,b:50});
mixWave.onpointerup(pointer(410));
assert.equal(A,40);assert.equal(B,50);assert.equal(v.currentTime,40);assert(!v.paused);
leftHandle.onpointerdown(pointer(405));leftHandle.onpointerup(pointer(425));
assert.equal(A,42);assert.equal(B,50);
rightHandle.onpointerdown(pointer(516));rightHandle.onpointerup(pointer(546));
assert.equal(A,42);assert.equal(B,53);
v.currentTime=53.05;draw(true);assert.equal(v.currentTime,42);
v.pause();rightHandle.onpointerdown(pointer(530));rightHandle.onpointermove(pointer(860));rightHandle.onpointercancel(pointer(860));
assert.equal(B,53);assert.deepEqual(loopRange,{a:42,b:53});assert(v.paused);
leftHandle.onpointerdown(pointer(420));leftHandle.onpointerup(pointer(900));
assert(Math.abs(B-A-.1)<.0001);assert(v.paused);
loop();assert.equal(A,null);assert.equal(B,null);assert($('loopRegion').hidden);
v.currentTime=195;loop();assert.deepEqual(loopRange,{a:185,b:197});
assert.equal(A,185);assert.equal(B,197);assert.equal(v.currentTime,185);assert(!v.paused);
clearLoop();v.currentTime=0;loop();v.currentTime=4.1;markLoopEnd();
assert.equal(A,0);assert.equal(B,4.1);
assert.equal(mode,'minus');assert(muted.has('guitar'));
clearLoop();v.duration=4;loop();assert.deepEqual(loopRange,{a:0,b:4});
clearLoop()
`,env);
console.log('Immediate loop playback, selected range, reverse drag, adjustable A/B edges, cancellation, repeat and mix OK');
