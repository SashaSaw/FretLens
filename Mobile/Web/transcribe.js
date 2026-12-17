function runModel(pcm,signal,progress){
 const source=id=>document.getElementById(id).textContent;
 const url=id=>URL.createObjectURL(new Blob([source(id)],{type:'text/javascript'}));
 const bytes=id=>{
  const s=atob(source(id)),a=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);
  return a
 };
 const script=url('workerSource');
 let worker;
 return new Promise((resolve,reject)=>{
  worker=new Worker(script);
  signal.onabort=()=>reject(new DOMException('Cancelled','AbortError'));
  worker.onerror=e=>reject(Error(e.message||'Could not start the transcription worker.'));
  worker.onmessage=({data})=>{
   if(data.error)reject(Error(data.error));
   else if(data.progress!=null)progress(data.progress);
   else resolve(data)
  };
  const wasm=bytes('wasmData'),model=bytes('pitchModel');
  worker.postMessage({pcm,wasm,model},[pcm.buffer,wasm.buffer,model.buffer])
 }).finally(()=>{
  signal.onabort=null;worker?.terminate();URL.revokeObjectURL(script);
 })
}

let analysisJob=null;
function cancelAnalysis(){
 analysisJob?.abort();
 $('analysis').close()
}
function chooseImport(video){
 $('importOptions').close();
 $(video?'pickVideo':'pickFile').click()
}
async function analyseVideo(file,signal){
 const report=(label,value)=>{
  if(signal.aborted)throw new DOMException('Cancelled','AbortError');
  $('analysisStep').textContent=label;$('analysisBar').value=value
 };
 report('Reading the soundtrack…',.03);
 const context=new OfflineAudioContext(1,1,22050);
 const buffer=await context.decodeAudioData(await file.arrayBuffer()).catch(()=>{
  throw Error('Could not decode the soundtrack. Try an MP4 video with AAC audio.')
 });
 const n=buffer.length,pcm=new Float32Array(n);
 for(let channel=0;channel<buffer.numberOfChannels;channel++){
  const samples=buffer.getChannelData(channel);
  for(let i=0;i<n;i++)pcm[i]+=samples[i]/buffer.numberOfChannels
 }
 const mix=[],step=Math.max(1,Math.ceil(n/Math.min(30000,Math.max(500,buffer.duration*80))));
 let peak=0;
 for(let i=0;i<n;i+=step){
  let value=0;
  for(let j=i;j<Math.min(i+step,n);j++)value=Math.max(value,Math.abs(pcm[j]));
  peak=Math.max(peak,value);mix.push(value)
 }
 if(peak<.0001)throw Error('This video has no audible soundtrack.');
 report('Loading Basic Pitch…',.08);
 const {rows,events}=await runModel(pcm,signal,f=>report('Detecting notes · '+Math.round(f*100)+'%',.1+f*.82));
 report('Preparing your tab…',.95);
 if(!rows.length)throw Error('No guitar notes detected. Try a recording with clearer guitar.');
 return {title:file.name.replace(/\.[^.]+$/,'')||'Video',duration:buffer.duration,
  rows,events,waves:{mix:mix.map(x=>Math.round(100*x/peak))},motion:[],visual:[],video:true}
}
async function importVideo(file){
 if(!file||analysisJob)return;
 const job=analysisJob=new AbortController();
 $('analysis').showModal();
 try{
  const data=await analyseVideo(file,job.signal);
  if(job.signal.aborted)return;
  const key='video-'+Date.now();
  // Store both records together, so a failed import never leaves an empty library entry.
  await new Promise((resolve,reject)=>{
   const tx=database.transaction(['files','songs'],'readwrite');
   const cancel=()=>tx.abort();
   job.signal.addEventListener('abort',cancel);
   tx.oncomplete=()=>{job.signal.removeEventListener('abort',cancel);resolve()};
   tx.onabort=()=>reject(tx.error||Error('Unable to save this video. Check free space.'));
   tx.objectStore('files').put({data,clip:file.slice(0,file.size,file.type||'video/mp4')},key);
   tx.objectStore('songs').put({id:key,title:data.title,duration:data.duration,count:data.rows.length,imported:Date.now()/1000,video:true},key)
  });
  entries=await record('songs');songs=entries;
  await openPhone(key)
 }catch(e){if(!job.signal.aborted)mobileError(e)}
 finally{
  if(analysisJob===job){analysisJob=null;$('analysis').close()}
 }
}
