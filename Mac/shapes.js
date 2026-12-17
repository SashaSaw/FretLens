const tuning=[40,45,50,55,59,64],tones='C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ');
const pitch=p=>tones[p%12]+(Math.floor(p/12)-1);
const shapes=[
 ['',0,4,7],['m',0,3,7],['7',0,4,7,10],['maj7',0,4,7,11],['m7',0,3,7,10],
 ['m7♭5',0,3,6,10],['dim',0,3,6],['dim7',0,3,6,9],['aug',0,4,8],
 ['sus4',0,5,7],['sus2',0,2,7],['6',0,4,7,9],['m6',0,3,7,9],
 ['9',0,2,4,7,10],['maj9',0,2,4,7,11],['m9',0,2,3,7,10],['add9',0,2,4,7],
 ['7sus4',0,5,7,10],['9sus4',0,2,5,7,10],['13',0,4,7,9,10],
 ['m(maj7)',0,3,7,11],['7♯9',0,3,4,7,10],['7♭9',0,1,4,7,10]];
function harmony(f){
 const notes=f.flatMap((v,i)=>v<0?[]:[tuning[i]+v]).sort((a,b)=>a-b);
 const pcs=[...new Set(notes.map(n=>n%12))];
 if(pcs.length<3)return null;
 for(const omit of [false,true])for(const root of pcs)for(const [name,...intervals] of shapes){
  if(omit&&(!intervals.includes(7)||intervals.length<4))continue;
  const pattern=intervals.filter(i=>!omit||i!==7);
  if(pattern.length===pcs.length&&pattern.every(i=>pcs.includes((root+i)%12))){
   return tones[root]+name+(root===pcs[0]?'':'/'+tones[pcs[0]])+(omit?' (no 5)':'')
  }
 }
 return null;
}
// Enumerate barre groups, then assign ordered fingers with a reach cost.
function fingering(f){
 const active=f.map((v,i)=>i).filter(i=>f[i]>0).sort((i,j)=>f[i]-f[j]||i-j);
 const base=f[active[0]];
 let best=Infinity,answer=null;
 function visit(left,last,score,digits,bars){
  if(score>=best)return;
  if(!left.length){answer={digits,bars};best=score;return}
  let i=left[0];
  for(let n=1;n<=left.length;n++){
   let j=left[n-1];
   if(f[i]!==f[j]||f.slice(i,j+1).some(v=>v>=0&&v<f[i]))break;
   for(let d=last+1;d<=4;d++){
    const next=digits.slice();
    for(const k of left.slice(0,n))next[k]=d;
    const cost=Math.abs(d-1-(f[i]-base))+(n>1?.4+(j-i-n+1)*.25+(d===4?2:0):0);
    visit(left.slice(n),d,score+cost,next,n>1?[...bars,[d,i,j]]:bars);
   }
  }
 }
 visit(active,0,0,f.map(v=>v===0?'O':'×'),[]);
 return answer;
}
function interpret(rows){
 let held=Array(6).fill(null);
 for(const r of rows){
  const t=r.time;
  r.frets.forEach((v,i)=>{
   if(v<0)return;
   let event=r.detections.find(e=>e[1]===tuning[i]+v);
   held[i]={v,end:event?.[3]??t+.16}
  });
  const context=held.map((h,i)=>r.frets[i]>=0?r.frets[i]:h&&h.end>t+.035?h.v:-1);
  const positive=context.filter(v=>v>0);
  const canHold=Math.max(...positive)-Math.min(...positive)<=4&&fingering(context);
  r.grip=canHold?context:r.frets;
  if(!canHold)held=held.map((h,i)=>r.frets[i]<0?null:h);
  r.suggestion=fingering(r.grip);
  r.chord=harmony(r.grip);
  r.ringing=r.grip.some((v,i)=>v!==r.frets[i]);
  r.pitches=r.frets.flatMap((v,i)=>v<0?[]:[v+tuning[i]]);
 }
 for(const r of rows){
  if(r.chord)continue;
  const nearby=rows.filter(q=>q.chord&&Math.abs(r.time-q.time)<1.6&&r.frets.every((v,i)=>v<0||q.grip[i]===v));
  nearby.sort((a,b)=>Math.abs(a.time-r.time)-Math.abs(b.time-r.time));
  r.near=nearby[0];
 }
}

function guide(rows){
 const out=['Suggested fretting hand · standard tuning, low E to high e',
 '1 index, 2 middle, 3 ring, 4 little, O open, × skip. A repeated finger indicates a barre.',
 'Nearby = a neighbouring chord containing the same fretted notes. Sustain = includes earlier notes.',
 'Seconds | Played | Chord / note | Source | Grip | Fingers'];
 for(const r of rows){
  const q=r.near||r;
  out.push([r.time.toFixed(3),r.pitches.map(pitch).join(' '),q.chord||'—',r.near?'Nearby':r.ringing?'Sustain':'Attack',q.grip.map(v=>v<0?'×':v).join(' '),q.suggestion?.digits.join(' ')||'Simplify grip'].join(' | '));
 }
 return out.join('\n')
}
