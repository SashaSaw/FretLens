const fs=require('fs'),vm=require('vm'),assert=require('assert');
const code=fs.readFileSync('FretLens.app/Contents/Resources/studio.html','utf8').split('<script>')[1].split('</script>')[0];
let calls=0;
const context=new Proxy({},{get:()=>()=>{calls++}});
function el(){
 return {style:{},clientWidth:780,clientHeight:230,hidden:false,children:[],append(){},classList:{toggle(){}},addEventListener(){},replaceChildren(){},setAttribute(){},getContext(){return context},animate(){return {pause(){},play(){},cancel(){}}},pause(){},paused:true,currentTime:0,nextElementSibling:{style:{}},value:'6'}
}
const elements={},messages=[];
const env={console,Option:class{},requestAnimationFrame(){},ResizeObserver:class{observe(){}},document:{getElementById(id){return elements[id]??=el()},createElement:el,querySelector:el},window:{scrollTo(){},addEventListener(){},webkit:{messageHandlers:{studio:{postMessage(o){messages.push(o)}}}}},devicePixelRatio:2,assert};
vm.createContext(env);
vm.runInContext(code,env);
const rows=Array.from({length:385},(_,i)=>({
 time:i*.5,frets:i%2?[8,-1,9,9,8,-1]:[-1,-1,-1,-1,8,-1],
 hand:i%3?8:null,detections:[[i*.5,67,.85,i*.5+.3]]
}));
env.session={duration:197,rows,waves:{mix:[50,20,70]},motion:[],visual:[],events:rows.flatMap(r=>r.detections)};
vm.runInContext("makeMixer=()=>{};load([], 'demo',session,null)",env);
env.cached=JSON.parse(messages.find(m=>m.op==='cache').data);
vm.runInContext("interpret=()=>{throw Error('Unexpected recomputation')};load([], 'demo',session,cached)",env);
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
