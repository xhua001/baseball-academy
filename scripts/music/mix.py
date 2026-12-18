"""Offline master and verify. The game only loads the finished MP3 files."""
from pathlib import Path
import numpy as np
from scipy import signal, ndimage
import imageio_ffmpeg, subprocess, re, sys, json, os
from concurrent.futures import ThreadPoolExecutor
from score import tracks

ROOT=Path(__file__).resolve().parents[2]
TEMP=Path(sys.argv[1]).resolve()
OUT=ROOT/'public/assets/music'
OUT.mkdir(exist_ok=True,parents=True)
FF=imageio_ffmpeg.get_ffmpeg_exe()
SR=32000
def ff(*args, data=None):
    return subprocess.run([FF,'-nostdin','-hide_banner','-y',*map(str,args)],input=data,
                          capture_output=True,check=True)
def loudness(*args,data=None):
    log=ff(*args,'-filter:a','ebur128=peak=true:framelog=verbose','-f','null','-',data=data).stderr.decode(errors='replace')
    return tuple(float(re.findall(s,log)[-1]) for s in (r'I:\s*([-\d.]+) LUFS',r'Peak:\s*([-\d.]+) dBFS'))
def mix(key):
    dest=OUT/(key+'.mp3')
    work=TEMP/'render'/key
    env={**os.environ,'NODE_PATH':str(TEMP/'tools/node_modules')}
    if not work.with_suffix('.f32').is_file():
        subprocess.run(['node',ROOT/'scripts/music/render.cjs',TEMP/'tools/bank.sf2',work],check=True,env=env)
    x=np.fromfile(work.with_suffix('.f32'),dtype='<f4').reshape(-1,2)
    assert .0001<np.std(x)<1
    # High-pass with circular padding. Gentle master compression follows the stereo envelope.
    filt=signal.butter(2,34,'highpass',fs=SR,output='sos')
    x=signal.sosfilt(filt,np.vstack([x[-SR:],x]),axis=0)[SR:].astype('f')
    env=ndimage.uniform_filter1d((x*x).mean(axis=1),int(.12*SR),mode='wrap')
    x*=((.48+np.maximum(env,0)/env.mean())**(-.19))[:,None]
    raw=['-f','f32le','-ar',SR,'-ac',2,'-i','pipe:0']
    loud,_=loudness(*raw,data=x.tobytes())
    x*=10**((-17-loud)/20)
    # Look-ahead peak limiter, periodic window so head and tail use the same gain.
    peak=ndimage.maximum_filter1d(np.abs(x).max(axis=1),int(.075*SR),mode='wrap')
    reduction=ndimage.uniform_filter1d(np.minimum(1,.77/(peak+1e-8)),int(.045*SR),mode='wrap')
    x*=reduction[:,None]
    encoded=TEMP/'render'/(key+'.mp3')
    ff(*raw,'-c:a','libmp3lame','-b:a','128k','-write_xing','1','-metadata','title='+tracks[key][0],encoded,data=x.tobytes())
    loud,pk=loudness('-i',encoded)
    y=np.frombuffer(ff('-loglevel','error','-i',encoded,'-f','f32le','-').stdout,dtype='<f4').reshape(-1,2)
    seam=float(abs(y[-1]-y[0]).max())
    seam_db=round(20*np.log10(max(seam,1e-8)),1)
    assert 90<=len(y)/SR<=150 and len(y)==len(x) and -22<loud<-14 and pk<0 and seam<.06,(key,loud,pk,seam)
    dest.write_bytes(encoded.read_bytes())
    info=dict(key=key,title=tracks[key][0],bpm=tracks[key][1],seconds=round(len(x)/SR,3),LUFS=loud,truePeak=pk,seamDb=float(seam_db))
    print(info,flush=True)
    return info

if __name__=='__main__':
    with ThreadPoolExecutor(2) as pool:
        result=list(pool.map(mix,sys.argv[2:] or tracks))
    if len(result)==len(tracks):
        (TEMP/'measurements.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')

