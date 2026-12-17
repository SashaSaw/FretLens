"""Local audio / video guitar transcription."""
import argparse, json, subprocess
from pathlib import Path
from importlib.metadata import distribution
import cv2
import numpy as np
import onnxruntime as ort
from scipy.signal import find_peaks
from scipy.ndimage import median_filter

TUNING = (40,45,50,55,59,64)
RATE, HOP = 22050, 256

def decode(path):
    return np.frombuffer(subprocess.check_output([
        'ffmpeg','-v','error','-i',str(path),'-ac','1','-ar',str(RATE),
        '-f','f32le','-']),np.float32)

def predict(audio):
    model = distribution('basic-pitch').locate_file('basic_pitch/saved_models/icassp_2022/nmp.onnx')
    s = ort.InferenceSession(str(model),providers=['CPUExecutionProvider'])
    # Discard context at both ends and keep a constant sample clock.
    x = np.pad(audio,(16*HOP,43844))
    chunks=[]
    for i in range(0,len(audio),140*HOP):
        note,onset=s.run(['StatefulPartitionedCall:1','StatefulPartitionedCall:2'],
                         {s.get_inputs()[0].name:x[None,i:i+43844,None]})
        chunks.append(np.stack([note[0,16:-16],onset[0,16:-16]],axis=1))
    return np.concatenate(chunks)[:len(audio)//HOP].transpose(1,0,2)

def detect(pred,threshold=.36,offset=0):
    notes,onsets=pred
    events=[]
    for pitch in range(40,87):
        n=median_filter(notes[:,pitch-21],3)
        o=onsets[:,pitch-21]
        peaks=find_peaks(o,height=threshold,distance=9,prominence=.08)[0]
        last=-100
        for i in peaks:
            if n[i:i+10].max()<.28 or (n[i:i+13]>.19).sum()<5: continue
            if i-last<20 and n[last:i].min()>.24 and o[i]<.55: continue
            j=i+5
            while j<len(n) and n[j]>.18: j+=1
            events.append([round((offset+i*HOP)/RATE,3),pitch,round(float(o[i]),3),round((offset+j*HOP)/RATE,3)])
            last=i
    return sorted(events)

def frames(video,fps,width,height):
    size=width*height*3
    with subprocess.Popen(['ffmpeg','-v','error','-i',str(video),'-vf',
            f'fps={fps},scale={width}:{height}','-pix_fmt','bgr24','-f','rawvideo','-'],
            stdout=subprocess.PIPE) as p:
        while data:=p.stdout.read(size):
            yield np.frombuffer(data,np.uint8).reshape(height,width,3)
    if p.returncode: raise RuntimeError('Video decoding failed')

def track(video,profile):
    c=json.loads(Path(profile).read_text())
    fps=c['fps']
    args=(fps,*c['size'])
    x,y,w,h=c['anchor']
    ref=subprocess.check_output(['ffmpeg','-v','error','-ss',str(c['time']),'-i',str(video),
        '-frames:v','1','-vf','scale=%d:%d'%tuple(c['size']),'-f','image2pipe','-vcodec','png','-'])
    template=cv2.imdecode(np.frombuffer(ref,np.uint8),1)[y:y+h,x:x+w]
    # Search along the neck in reference coordinates, translating with the body.
    x0,y0,x1,y1=c['neck']
    length=int(np.hypot(x1-x0,y1-y0))
    u=np.linspace(0,1,length)
    v=np.arange(-c['radius'],c['radius']+1)[:,None]
    X=np.rint(x0+(x1-x0)*u-v*(y1-y0)/length).astype(int)
    Y=np.rint(y0+(y1-y0)*u+v*(x1-x0)/length).astype(int)
    out=[]
    a,b,d,e=c['search']
    for i,im in enumerate(frames(video,*args)):
        match=cv2.matchTemplate(im[b:e,a:d],template,cv2.TM_CCOEFF_NORMED)
        _,score,_,(cx,cy)=cv2.minMaxLoc(match)
        pos=None
        if score>=c['min_match']:
            xx,yy=X+cx+a-x,Y+cy+b-y
            valid=(xx>=0)&(xx<im.shape[1])&(yy>=0)&(yy<im.shape[0])
            strip=im[yy.clip(0,im.shape[0]-1),xx.clip(0,im.shape[1]-1)]
            mask=cv2.inRange(strip,np.array(c['low']),np.array(c['high']))>0
            weights=np.convolve((mask&valid).mean(0),np.ones(c['window'])/c['window'],'same')
            k=weights.argmax()
            if weights[k]>.32:
                center=np.average(u,weights=weights*(abs(np.arange(length)-k)<c['window']))
                pos=round(float(np.interp(center,*zip(*c['markers']))),2)
        out.append([round((i+.5)/fps,3),pos,round(score,3)])
    return out

def groups(events):
    batches=[]
    ends={}
    for event in events:
        t,p,c,end=event
        if t<ends.get(p,0)-.03 and c<.72: continue
        ends[p]=end
        if not batches or t-batches[-1][0][0]>.095: batches.append([])
        batches[-1].append(event)
    for batch in batches:
        pitches={e[1]:e for e in batch}
        # Suppress likely octave partials, especially above the hand.
        kept=[e for p,e in pitches.items() if not (
            p>=72 and p-12 in pitches and pitches[p-12][2]>=e[2]-.07)]
        yield batch[0][0],sorted(kept,key=lambda e:-e[2])[:6]

def options(notes,hand):
    states=[(0.,(-1,)*6)]
    for _,p,conf,_ in notes:
        new=[]
        for cost,s in states:
            new.append((cost+3.6*conf+1,s))
            for k,base in enumerate(TUNING):
                f=p-base
                if s[k]>=0 or not 0<=f<=22: continue
                shape=s[:k]+(f,)+s[k+1:]
                frets=[v for v in shape if v>0]
                span=max(frets,default=0)-min(frets,default=0)
                if span>5: continue
                penalty=.035*f if hand is None else (.64*abs(f-hand) if f else 1.5)
                new.append((cost+penalty,shape))
        states=sorted(new)[:100]
    result=[]
    for cost,s in states:
        if max(s)<0: continue
        frets=[v for v in s if v>0]
        center=sum(frets)/max(len(frets),1)
        span=max(frets,default=0)-min(frets,default=0)
        result.append((cost+.19*span**2,s,center))
    return sorted(result)[:32]

def solve(events,track):
    rows=[]
    prev=[]
    for t,notes in groups(events):
        seen=[p for sec,p,_ in track if abs(sec-t)<.18 and p is not None]
        hand=round(float(np.median(seen)),1) if seen else None
        layer=[]
        for cost,shape,center in options(notes,hand):
            move,index=min(((v+.34*abs(center-old)*min(1,.65/(t-rows[-1][0]+.001))
                             +.13*sum((a>=0)!=(b>=0) for a,b in zip(shape,s)),i)
                            for i,(v,s,old,_) in enumerate(prev)),default=(0,None))
            layer.append((cost+move,shape,center,index))
        if layer:
            rows.append((t,hand,notes,layer))
            prev=layer
    if not rows: return []
    idx=min(range(len(prev)),key=lambda i:prev[i][0])
    result=[]
    for t,hand,notes,layer in reversed(rows):
        _,s,_,idx=layer[idx]
        result.append(dict(time=t,hand=hand,frets=list(s),detections=notes))
    return result[::-1]

def tab(rows):
    lines=['Standard tuning • high e first • columns show attacks, time in seconds',
           '* = hand position estimated from video • - = no new attack','']
    for start in range(0,len(rows),12):
        block=rows[start:start+12]
        lines.append('   '+''.join(f"{r['time']:7.2f}" for r in block))
        for k in reversed(range(6)):
            lines.append('EADGBe'[k]+' |'+''.join(str(r['frets'][k] if r['frets'][k]>=0 else '-').rjust(7,'-') for r in block)+'|')
        lines.append('   '+''.join(('*' if r['hand'] is not None else ' ').rjust(7) for r in block)+'\n')
    return '\n'.join(lines)

def export(rows,out,video,audio):
    if not rows: raise ValueError('No guitar notes detected. Try a lower threshold.')
    out=Path(out)
    out.mkdir(exist_ok=True,parents=True)
    (out/'tab.txt').write_text(tab(rows))
    (out/'events.json').write_text(json.dumps(rows,indent=2))
    import os
    from urllib.parse import quote
    html=Path(__file__).with_name('viewer.html').read_text()
    for key,path in [('VIDEO',video),('STEM',audio)]:
        html=html.replace('@'+key+'@',quote(os.path.relpath(path,out)))
    (out/'index.html').write_text(html.replace('@DATA@',json.dumps(rows)))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('video')
    parser.add_argument('--audio',help='Time-aligned isolated guitar track')
    parser.add_argument('--profile',help='JSON fretboard calibration')
    parser.add_argument('--threshold',type=float,default=.52)
    parser.add_argument('--out',default='result')
    args=parser.parse_args()
    audio=args.audio or args.video
    trackdata=track(args.video,args.profile) if args.profile else []
    events=detect(predict(decode(audio)),args.threshold)
    rows=solve(events,trackdata)
    export(rows,args.out,args.video,audio)
    print(len(rows),'attacks,',sum(r['hand'] is not None for r in rows),'with hand estimates')
