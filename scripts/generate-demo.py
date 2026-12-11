#!/usr/bin/env python3
"""Original synthesized four-track demo. No external recordings or inference claims."""
import json, subprocess, wave, math
from pathlib import Path
import numpy as np
import pretty_midi
ROOT = Path(__file__).resolve().parents[1] / 'public/demo'
ROOT.mkdir(parents=True, exist_ok=True)
SR=44100; D=30; BPM=120; BEAT=60/BPM
rng=np.random.default_rng(42)
tracks={s:np.zeros(SR*D,dtype=np.float32) for s in ('vocals','drums','bass','other')}
notes={'vocals':[], 'bass':[]}
def add(track,start,dur,pitch,amp,kind):
 n=min(int(dur*SR),SR*D-int(start*SR)); t=np.arange(n)/SR; f=440*2**((pitch-69)/12)
 env=np.minimum(t/.012,1)*np.minimum((dur-t)/.045,1); env=np.clip(env,0,1)
 if kind=='bass': y=np.sin(2*np.pi*f*t)+.22*np.sin(4*np.pi*f*t)
 elif kind=='lead': y=np.sin(2*np.pi*f*t+.12*np.sin(2*np.pi*5*t))+.23*np.sin(4*np.pi*f*t)+.12*np.sin(6*np.pi*f*t)
 else: y=np.sin(2*np.pi*f*t)+.12*np.sin(4*np.pi*f*t)
 i=int(start*SR); tracks[track][i:i+n]+=amp*y*env
for beat in range(60):
 start=beat*BEAT; root=[48,45,41,43][(beat//4)%4]; p=root-12+(12 if beat%4==3 else 0)
 add('bass',start,.42,p,.105,'bass'); notes['bass'].append((start,start+.42,p))
 if beat%2==0:
  p=[72,76,79,76,74,77,81,77][(beat//2)%8]; add('vocals',start,.8,p,.085,'lead');notes['vocals'].append((start,start+.8,p))
 if beat%4==0:
  for p in [root+12,root+16 if root!=45 else root+15,root+19]: add('other',start,1.85,p,.045,'pad')
 for off in [0,.25]:
  n=min(int(.09*SR),SR*D-int((start+off)*SR));t=np.arange(n)/SR;i=int((start+off)*SR);tracks['drums'][i:i+n]+=.025*rng.normal(size=n)*np.exp(-45*t)
 n=int(.22*SR);t=np.arange(n)/SR;i=int(start*SR)
 if beat%2==0: tracks['drums'][i:i+n]+=.15*np.sin(2*np.pi*(45*t+2*(1-np.exp(-24*t))))*np.exp(-16*t)
 else: tracks['drums'][i:i+n]+=.065*rng.normal(size=n)*np.exp(-22*t)
tracks['mix']=sum(tracks.values()); peak=max(np.max(np.abs(x)) for x in tracks.values());scale=.85/max(peak,.85)
for name,x in tracks.items():
 x=x*scale; pcm=np.asarray(np.clip(x,-1,1)*32767,dtype='<i2');path=ROOT/f'{name}.wav'
 with wave.open(str(path),'wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes(pcm.tobytes())
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(path),'-codec:a','libmp3lame','-b:a','96k',str(ROOT/f'{name}.mp3')],check=True)
 peaks=lambda n:[round(float(np.max(np.abs(a))),4) for a in np.array_split(x,n)]
 (ROOT/f'{name}.peaks.json').write_text(json.dumps({'duration':D,'sample_rate':SR,'peaks':peaks(1600),'peaks_coarse':peaks(400)}))
for name,ns in notes.items():
 m=pretty_midi.PrettyMIDI(initial_tempo=BPM);inst=pretty_midi.Instrument(33 if name=='bass' else 80)
 for a,b,p in ns: inst.notes.append(pretty_midi.Note(velocity=80,pitch=p,start=a,end=b))
 m.instruments.append(inst);m.write(str(ROOT/f'{name}.mid'))
(ROOT/'meta.json').write_text(json.dumps({'title':'Lyrista Session 01','performer':'Original synthesized demo','license':'CC0-1.0','source':'local synthesized stems','excerpt':'30-second loop','model':'Synthetic fixture (not AI-separated)','device':'cpu','cpu':'local','separationSeconds':0,'totalSeconds':0,'duration':D,'bpm':BPM,'key':'C major','stems':['vocals','drums','bass','other'],'midi':{k:{'notes':len(v),'seconds':0} for k,v in notes.items()}},indent=2)+'\n')
