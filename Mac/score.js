let playhead,frames=[],info=[],panel=false, width=0,height=0,tiles=new Map(),lastInfo=-1,needleWidths=[],buckets=[];
function buildIndex(){
 frames=new Int32Array(Math.ceil(d.duration*1000)+2);
 let row=-1;
 for(let i=0;i<frames.length;i++){
  while(row+1<d.rows.length&&d.rows[row+1].time*1000<=i+.001)row++;
  frames[i]=row
 }
 buckets=[];
 for(const e of d.events)for(let s=Math.floor(e[0]);s<=Math.floor(e[3]);s++)(buckets[s]??=[]).push(e)
 info=Array.from({length:Math.ceil(d.duration*10)+2},(_,i)=>describe(i/10))
}
function indexAt(t){
 let a=0,b=d.rows.length;
 while(a<b){let m=(a+b)>>1;if(d.rows[m].time>t)b=m;else a=m+1}
 return a-1
}
function waveforms(){
 needleWidths=[];
 for(const k of ['mix',...tracks]){
  const el=$('wave'+k),values=d.waves[k];
  const [c,w,h]=ctx(el.id);
  needleWidths.push([el.nextElementSibling,w]);
  for(let x=0;x<w;x+=2.5){
   let p=0;
   for(let j=Math.floor(x/w*values.length);j<Math.ceil((x+2.5)/w*values.length);j++)p=Math.max(p,values[j]||0);
   const a=Math.max(.75,p*h*.0047);box(c,x,h/2-a,1.5,2*a,colors[k])
  }
 }
}
function details(){
 panel=!panel;$('detail').textContent=panel?'Hide pitches':'Show pitches';
 $('score').classList.toggle('expanded',panel);resetScore()
}
function resetScore(){
 if(!d)return;
 playhead?.cancel();
 for(const el of tiles.values()){el.width=0;el.height=0}
 tiles.clear();$('tiles').replaceChildren();lastInfo=-1;
 width=$('view').clientWidth;height=$('view').clientHeight;span=+$('zoom').value;
 waveforms();
 const [c,w,h]=ctx('axis'),dy=(height-82-(panel?135:0))/5;
 c.font='600 13px ui-monospace,monospace';
 for(let j=0;j<6;j++)text(c,'eBGDAE'[j],w/2,58+j*dy,white);
 if(panel){c.font='10px -apple-system';text(c,'Hand',w/2,h-116);text(c,'Move',w/2,h-99);for(let n=48;n<=84;n+=12)text(c,pitch(n),w/2,h-7-(n-40)*1.7)}
 for(let n=-1;n<=Math.ceil(d.duration/span);n++)tile(n);
 playhead=$('tiles').animate([{transform:'translate3d('+width*.28+'px,0,0)'},{transform:'translate3d('+(width*(.28-d.duration/span))+'px,0,0)'}],{duration:d.duration*1000,fill:'both',easing:'linear'});
 align();draw(true)
}
function tile(n){
 const el=document.createElement('canvas'),scale=Math.max(1,Math.min(2,devicePixelRatio,Math.floor(Math.sqrt(48000000/(width*height*(2+d.duration/span))))));
 el.width=width*scale;el.height=height*scale;
 el.style.cssText='width:'+width+'px;height:'+height+'px;left:'+(n*width)+'px';
 const c=el.getContext('2d');c.scale(scale,scale);c.textAlign='center';c.textBaseline='middle';c.font='11px ui-monospace,monospace';
 const a=n*span,b=a+span,x=t=>(t-a)/span*width,dy=(height-82-(panel?135:0))/5;
 for(let i=0;i<span*2;i++){
  const t=a+i/2;if(t<0||t>d.duration)continue;
  box(c,x(t),25,1,height-30,i%2?'#1e2229':'#2c323c');
  if(i%2===0)text(c,clock(t),x(t)+20,14)
 }
 for(let j=0;j<6;j++)box(c,0,58+j*dy,width,1+j*.13,'#414854');
 if(panel){
  for(let j=Math.max(0,a*4);j<Math.min(b*4,d.motion.length);j++){
   let m=Math.min(13,d.motion[j]*.7);box(c,x(j/4),height-92-m,width/span/4-1,m,'#7a8fa8')
  }
  for(let j=Math.max(0,6*a);j<Math.min(6*b,d.visual.length);j++){
   const [sec,pos]=d.visual[j];if(pos!=null)box(c,x(sec-1/12),height-112-pos*.6,width/span/6+1,3,gold)
  }
  const events=new Set();
  for(let s=a;s<b;s++)for(const e of buckets[s]||[])events.add(e);
  for(const [t,p,f,end] of events){c.globalAlpha=.45+.55*f;box(c,x(t),height-7-(p-40)*1.7,Math.max(3,x(end)-x(t)),2.8,mint)}
  c.globalAlpha=1;
 }
 let previous=-Infinity;
 for(let j=Math.max(0,indexAt(a-1.5));j<d.rows.length;j++){
  const r=d.rows[j];if(r.time>b+1)break;
  const X=x(r.time);
  if(r.chord&&X-previous>88){c.font='600 12px -apple-system';text(c,r.chord,X,33,mint);previous=X}
  c.font='600 14px ui-monospace,monospace';
  r.frets.forEach((f,i)=>{
   if(f<0)return;
   const y=58+(5-i)*dy;
   c.fillStyle=r.hand!=null?'#463327':'#2d3541';c.beginPath();c.roundRect(X-10,y-10,20,20,5);c.fill();
   text(c,f,X,y,r.hand!=null?gold:white)
  })
 }
 $('tiles').append(el);tiles.set(n,el)
}
function align(){
 if(!playhead)return;
 playhead.currentTime=(scrub?.at??v.currentTime)*1000;playhead.playbackRate=v.playbackRate;
 if(scrub||v.paused||v.seeking||v.readyState<2)playhead.pause();else playhead.play()
}
for(const event of ['playing','seeked','pause','ratechange','ended'])v.addEventListener(event,align);
for(const event of ['waiting','seeking'])v.addEventListener(event,()=>playhead?.pause());
$('view').onclick=e=>{
 const t=v.currentTime+(e.offsetX/width-.28)*span;
 const near=d.rows[indexAt(t+span*10/width)];
 seek(near&&Math.abs(t-near.time)<span*10/width?near.time:t)
};

document.querySelector('.screen').onclick=toggle;
function draw(force=false){
 if(!d||!width||!playhead)return;
 const t=scrub?.at??v.currentTime;
 if(!scrub&&B!==null&&t>=B&&!v.seeking){seek(A);return}
 if(!force&&last===t)return;
 last=t;
 const i=frames[Math.round(t*1000)]??(d.rows.length-1);
 if(i!==idx||force){idx=i;grip(i)}
 if(!force&&Math.abs(t-lastInfo)<.075)return;
 lastInfo=t;$('time').textContent=clock(t);
 for(const [el,w] of needleWidths)el.style.transform='translate3d('+t/d.duration*w+'px,0,0)';
 $('inspect').textContent=info[Math.floor(t*10)]||'';
 if(!v.seeking&&Math.abs(playhead.currentTime/1000-t)>.09)align()
}
function describe(t){
 const i=frames[Math.round(t*1000)];
 const r=d.rows[i],sample=d.visual[Math.floor(t*6)];
 const line=[...new Map((buckets[Math.floor(t)]||[]).filter(e=>e[0]<=t+.01&&e[3]>t).map(e=>[e[1],e])).values()].map(e=>pitch(e[1])+' '+(440*2**((e[1]-69)/12)).toFixed(1)+' Hz ('+e[2].toFixed(2)+')');
 const shape=f=>f.map(v=>v<0?'×':v).join(' ');
 return t.toFixed(1)+' s  ·  '+(sample?'Camera '+sample[2].toFixed(2)+' · ':'')+(sample?.[1]!=null?'Hand ≈ fret '+sample[1]:'No hand reading')+
 (r?'  ·  Tab '+shape(r.frets)+(r.audioFrets&&shape(r.audioFrets)!==shape(r.frets)?'  ·  Audio estimate '+shape(r.audioFrets):'')+(r.reviewed?'  ·  Reviewed':''):'')+
 '  |  Pitch centres (onset score)  '+(line.join('  ')||'—')
}
$('zoom').onchange=resetScore;
new ResizeObserver(()=>{if(d&&($('view').clientWidth!==width||$('view').clientHeight!==height))resetScore()}).observe($('view'));
window.onresize=resetScore;
