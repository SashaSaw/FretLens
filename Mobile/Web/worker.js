// The worker owns the model and PCM until completion or cancellation.
const rate=22050,hop=256,openStrings=[40,45,50,55,59,64];
async function analyse(pcm,model,wasm){
 ort.env.wasm.numThreads=1;
 ort.env.wasm.initTimeout=20000;
 ort.env.wasm.wasmBinary=wasm;

 const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']});
 const frames=Math.floor(pcm.length/hop);
 const notes=new Float32Array(frames*88),onsets=new Float32Array(frames*88);
 const input=new Float32Array(43844);
 for(let frame=0;frame<frames;frame+=140){
  const start=(frame-16)*hop;
  input.fill(0);
  input.set(pcm.subarray(Math.max(0,start),start+input.length),Math.max(0,-start));
  const out=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',input,[1,input.length,1])},
    ['StatefulPartitionedCall:1','StatefulPartitionedCall:2']);
  const end=(16+Math.min(140,frames-frame))*88;
  notes.set(out['StatefulPartitionedCall:1'].data.subarray(16*88,end),frame*88);
  onsets.set(out['StatefulPartitionedCall:2'].data.subarray(16*88,end),frame*88);
  postMessage({progress:Math.min(1,(frame+140)/frames)})
 }
 await session.release();
 return detectNotes(notes,onsets,frames)
}
function detectNotes(notes,onsets,count){
 const events=[],time=i=>Math.round(i*hop/rate*1000)/1000;
 for(let midi=40;midi<=86;midi++){
  const strength=new Float32Array(count),peaks=[];
  const at=i=>notes[i*88+midi-21],on=i=>onsets[i*88+midi-21];
  for(let i=1;i<count-1;i++){
   const a=at(i-1),b=at(i),c=at(i+1);
   strength[i]=a+b+c-Math.max(a,b,c)-Math.min(a,b,c);
   if(on(i)>=.52&&on(i)>on(i-1)&&on(i)>=on(i+1)){
    if(i-peaks.at(-1)<9){if(on(i)>on(peaks.at(-1)))peaks.pop();else continue}
    peaks.push(i)
   }
  }
  let last=-100;
  for(const i of peaks){
   if(Math.max(...strength.subarray(i,i+10))<.28||strength.subarray(i,i+13).filter(x=>x>.19).length<5)continue;
   if(i-last<20&&on(i)<.55&&Math.min(...strength.subarray(last,i))>.24)continue;
   let j=i+5;while(j<count&&strength[j]>.18)j++;
   events.push([time(i),midi,+on(i).toFixed(3),time(j)]);last=i
  }
 }
 return events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
}
// Beam search across strings, then backtrack through the least costly chord sequence.
function fingerings(group){
 let states=[{cost:0,frets:Array(6).fill(-1)}];
 for(const [,pitch,confidence] of group){
  const next=[];
  for(const {cost,frets} of states){
   next.push({cost:cost+1+3.6*confidence,frets});
   for(let s=0;s<6;s++){
    const f=pitch-openStrings[s];
    if(f<0||f>22||frets[s]>=0)continue;
    const shape=frets.slice();shape[s]=f;
    const positive=shape.filter(x=>x>0);
    if(Math.max(...positive)-Math.min(...positive)>5)continue;
    next.push({cost:cost+.035*f,frets:shape})
   }
  }
  states=next.sort((a,b)=>a.cost-b.cost).slice(0,100)
 }
 return states.filter(s=>s.frets.some(f=>f>=0)).map(s=>{
  const values=s.frets.filter(f=>f>0);
  s.center=values.reduce((a,b)=>a+b,0)/(values.length||1);
  if(values.length)s.cost+=.19*(Math.max(...values)-Math.min(...values))**2;
  return s
 }).sort((a,b)=>a.cost-b.cost).slice(0,32)
}
function solveTab(events){
 const groups=[],ends=[];
 for(const e of events){
  const [t,p,c,end]=e;
  if(t<ends[p]-.03&&c<.72)continue;
  ends[p]=end;
  if(!groups.length||t-groups.at(-1).time>.095)groups.push({time:t,pitches:new Map()});
  groups.at(-1).pitches.set(p,e)
 }
 const layers=[];
 for(const {time,pitches} of groups){
  const detections=[...pitches.values()].filter(([,p,c])=>!(p>=72&&pitches.get(p-12)?.[2]>=c-.07))
   .sort((a,b)=>b[2]-a[2]).slice(0,6);
  const options=fingerings(detections),prev=layers.at(-1);
  if(!options.length)continue;
  if(prev)for(const s of options){
   let min=Infinity;
   for(const old of prev.options){
    let move=old.cost+.34*Math.abs(s.center-old.center)*Math.min(1,.65/(time-prev.time+.001));
    for(let j=0;j<6;j++)if((s.frets[j]>=0)!==(old.frets[j]>=0))move+=.13;
    if(move<min){min=move;s.previous=old}
   }
   s.cost+=min
  }
  layers.push({time,detections,options})
 }
 if(!layers.length)return [];
 let best=layers.at(-1).options.reduce((a,b)=>a.cost<b.cost?a:b);
 return layers.reverse().map(({time,detections})=>{
  const frets=best.frets;best=best.previous;return {time,frets,detections}
 }).reverse()
}
self.onmessage=async({data:{pcm,model,wasm}})=>{
 try{
  const events=await analyse(pcm,model,wasm);
  const rows=solveTab(events);
  postMessage({events,rows})
 }catch(e){postMessage({error:String(e)})}
};
