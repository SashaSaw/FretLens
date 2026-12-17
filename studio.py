"""Local worker. Each import has its own directory, with result.json committed last."""
import os, json, sys, signal, subprocess, tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent
os.environ.update(HF_HUB_OFFLINE='1',PATH='/opt/homebrew/bin:/usr/local/bin:'+os.environ['PATH'])
child=None

def stop(*_):
    if child and child.poll() is None:
        os.killpg(child.pid,signal.SIGTERM)
    raise SystemExit(130)

signal.signal(signal.SIGTERM,stop)
def run(*args):
    global child
    child=subprocess.Popen(list(map(str,args)),start_new_session=True,stdin=subprocess.DEVNULL)
    if child.wait(): raise RuntimeError(f'{Path(args[0]).name} failed. Check that the video has sound and enough disk space is available.')

def ff(*args): run('ffmpeg','-nostdin','-v','error','-y',*args)

def status(message):
    print(message,flush=True)
    (base/'progress').write_text(message)

import fretlens as f
import numpy as np
import cv2
names=['mix','guitar','vocals','bass','drums','piano','other']

def write(name,data):
    tmp=base/(name+'.tmp')
    tmp.write_text(json.dumps(data,separators=(',',':'),allow_nan=False))
    tmp.replace(base/name)

def prepare(src):
    status('Preparing video')
    ff('-i',src,'-map','0:v:0','-map','0:a:0','-vf',
           "scale=w='min(1280,iw)':h='min(960,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1",
           '-c:v','libx264','-preset','veryfast','-crf',20,'-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',video)
    with tempfile.TemporaryDirectory(dir=base) as tmp:
        work=Path(tmp)
        status('Separating guitar, vocals, bass, drums, piano and other audio')
        ff('-i',video,'-vn','-ar',44100,'-ac',2,work/'input.wav')
        run(ROOT/'.stems/bin/python','-m','demucs','--device','cpu','--shifts',0,'-n','htdemucs_6s','-o',work,work/'input.wav')
        stems=work/'htdemucs_6s/input'
        status('Measuring waveforms')
        waves={}
        for name in names:
            source=video if name=='mix' else stems/(name+'.wav')
            if name!='mix': ff('-i',source,'-c:a','aac','-b:a','192k',base/(name+'.m4a'))
            audio=f.decode(source)
            if name=='mix': length=len(audio)/f.RATE
            step=max(1,int(len(audio)/min(30000,max(500,length*80))))
            peaks=np.maximum.reduceat(abs(audio),np.arange(0,len(audio),step))
            waves[name]=np.rint(peaks/max(.001,float(peaks.max()))*100).astype(int).tolist()
        status('Detecting pitches and note attacks')
        events=f.detect(f.predict(f.decode(stems/'guitar.wav')),.52)
    status('Measuring video motion and scene changes')
    motion=[]
    prev=None
    for frame in f.frames(video,4,128,72):
        gray=cv2.cvtColor(frame,cv2.COLOR_BGR2GRAY)
        motion.append(round(float(cv2.absdiff(gray,prev).mean()),2) if prev is not None else 0)
        prev=gray
    ff('-ss',min(5,length*.2),'-i',video,'-frames:v','1','-vf','scale=600:-2',base/'cover.jpg')
    title=src.stem
    return dict(title=title,duration=length,waves=waves,motion=motion,events=events)

def calibration(points,t):
    ref=subprocess.check_output(['ffmpeg','-v','error','-ss',str(t),'-i',str(video),'-frames:v','1','-f','image2pipe','-vcodec','png','-'])
    img=cv2.imdecode(np.frombuffer(ref,np.uint8),1)
    h,w=img.shape[:2]
    def xy(p): return [max(0,min(n-1,round(float(v)*n))) for v,n in zip(p,[w,h])]
    (x,y),a,b,(sx,sy)=map(xy,points['points'])
    lo,hi=points['frets']
    dist=np.linalg.norm(np.subtract(a,b))
    if dist<35 or not 0<=lo<hi<=24: raise ValueError('Pick two different frets further apart, lower fret first.')
    color=np.median(img[max(0,sy-3):sy+4,max(0,sx-3):sx+4],axis=(0,1))
    delta=np.array([40,40,45])
    r=max(10,min(w,h)//25)
    markers=[[(1-2**(-(i-lo)/12))/(1-2**(-(hi-lo)/12)),i] for i in range(lo,hi+1)]
    return dict(size=[w,h],time=t,fps=6,anchor=[min(max(x-r,0),w-2*r),min(max(y-r,0),h-2*r),2*r,2*r],
        search=[max(0,x-w//4),max(0,y-h//4),min(w,x+w//4),min(h,y+h//4)],
        neck=a+b,radius=max(3,int(dist/(hi-lo)*.6)),window=min(int(dist),max(8,int(2*dist/(hi-lo)))),
        markers=markers,min_match=.69,low=np.maximum(0,color-delta).astype(int).tolist(),high=np.minimum(255,color+delta).astype(int).tolist())

def exported_rows(path, data):
    """Read only matching tab data. Never load audio or executable content from exports."""
    import math
    with Path(path).open('rb') as stream:
        prefix=stream.read(12)
        size=int.from_bytes(prefix[8:], 'little')
        if prefix[:8]!=b'FRETLENS' or not 0<size<=16*1024**2:
            raise ValueError('Invalid export')
        previous=json.loads(stream.read(size))
    if previous['events']!=data['events'] or abs(previous['duration']-data['duration'])>.01:
        raise ValueError('Different recording')
    def checked(time, frets):
        if not (0<=time<data['duration'] and len(frets)==6 and
                all(type(v) is int and -1<=v<=22 for v in frets)):
            raise ValueError('Invalid tab')
        return dict(time=time,frets=frets,detections=[],hand=None)
    rows={}
    for r in previous['rows']:
        row=checked(r['time'],r['frets'])
        row['reviewed']=r.get('reviewed') is True
        hand=r.get('hand')
        if isinstance(hand,(float,int)) and math.isfinite(hand) and 0<=hand<=24:
            row['hand']=hand
        row['detections']=[e for e in r.get('detections',[]) if e in data['events']]
        rows[round(row['time']*1000)]=row
    for key,frets in previous.get('edits',{}).items():
        ms=int(key)
        if frets is None:
            rows.pop(ms,None)
        else:
            rows[ms]=checked(ms/1000,frets)
    return [rows[k] for k in sorted(rows)]


def retry_rows(folder, mode, start, end, export_path=None):
    """Use aligned model windows and keep surrounding musical context for the solver."""
    data=json.loads((folder/'result.json').read_text())
    if not 0 <= start < end <= data['duration']+.001:
        raise ValueError('Choose a range within the recording.')
    events=data['events']
    if mode=='export':
        rows=exported_rows(export_path,data)
    else:
        if mode!='positions':
            threshold={'sensitive':.42,'standard':.52,'strict':.62}[mode]
            audio=f.decode(folder/'guitar.m4a')
            stride=140*f.HOP
            offset=max(0,int((start-3)*f.RATE)//stride*stride)
            stop=min(len(audio),int((end+3)*f.RATE))
            fresh=f.detect(f.predict(audio[offset:stop]),threshold,offset)
            # Keep an extra second for detection grouping on either side.
            inside=lambda t: start-1 <= t < end+1
            events=sorted([e for e in events if not inside(e[0])] +
                          [e for e in fresh if inside(e[0])])
        rows=f.solve(events,[])
    return [r for r in rows if start <= r['time'] < end]


def analyse(action,arg):
    if action=='preview':
        status('Comparing guitar notes')
        write('preview.json',retry_rows(base,**json.loads(arg)))
        return
    if action=='track':
        data=json.loads((base/'result.json').read_text())
        cfg=json.loads(arg)
        write('calibration.json',calibration(cfg,cfg['time']))
    else:
        data=prepare(Path(arg))
    visual=[]
    if action=='track':
        status('Tracking the fretting hand')
        visual=f.track(video,base/'calibration.json')
    status('Matching notes to strings')
    raw=f.solve(data['events'],[])
    rows=f.solve(data['events'],visual) if visual else raw
    baseline={r['time']:r['frets'] for r in raw}
    for r in rows: r['audioFrets']=baseline.get(r['time'])
    data.update(rows=rows,visual=visual)
    (base/'tab.txt').write_text(f.tab(rows) if rows else 'No guitar attacks detected.')
    write('result.json',data)
    status('Ready')

if __name__=='__main__':
    action,folder,arg=sys.argv[1:]
    base=Path(folder).resolve()
    base.mkdir(exist_ok=True,parents=True)
    video=base/'video.mp4'
    analyse(action,arg)
