# Nature recordings of First Fire (all CC0, from opengameart.org) -> sounds.js. Needs ffmpeg and numpy.
# Put the downloads in one folder and run: python3 art/sounds.py <folder>
import sys,subprocess as sp,base64,json,os
import numpy as np
D=sys.argv[1];S=44100
def read(f,s=0,t=None):return np.frombuffer(sp.run(['ffmpeg','-v','error','-ss',str(s)]+(['-t',str(t)] if t else [])+['-i',f'{D}/{f}','-ac','1','-ar',str(S),'-f','f32le','-'],capture_output=True,check=True).stdout,'<f4').astype(float)
def mix(a,b,sec):n=int(sec*S);w=np.linspace(0,1,n);return np.concatenate([a[:-n],a[-n:]*np.cos(w*np.pi/2)+b[:n]*np.sin(w*np.pi/2),b[n:]])
def ring(x,sec):                                     # fold the end over the start, so the sound goes round without a seam
    n=int(sec*S);w=np.linspace(0,1,n);y=x[:-n].copy();y[:n]=x[:n]*np.sin(w*np.pi/2)+x[-n:]*np.cos(w*np.pi/2);return y
OUT={}
def save(k,x,kb,rms):
    x=x-x.mean();x=x*rms/np.sqrt((x**2).mean());p=abs(x).max();x=np.tanh(x/.9)*.9 if p>.9 else x;L=len(x)/S;x=np.concatenate([x[-int(.15*S):],x,x[:int(.25*S)]])      # spare sound on both ends: mp3 adds a little silence
    m=sp.run(['ffmpeg','-v','error','-f','f32le','-ar',str(S),'-ac','1','-i','-','-b:a',f'{kb}k','-map_metadata','-1','-f','mp3','-'],input=x.astype('<f4').tobytes(),capture_output=True,check=True).stdout
    OUT[k]=[round(L,4),base64.b64encode(m).decode()];print(k,round(L,2),'s',len(m)//1024,'KB peak',round(p,2))
save('cricket',ring(read('crickets.mp3',.05,11.3),.6),56,.10)
a,b=read('wave1.flac'),read('wave4.flac');save('wave',ring(mix(mix(a,b,1.2),a*.8,1.2),1.1),56,.12)
save('bird',ring(read('birds.ogg'),1.5),56,.08)
save('fire',ring(read('fire.wav',4,17),1.),48,.07)
open(os.path.dirname(os.path.abspath(__file__))+'/../sounds.js','w').write('''// Nature recordings, made ready by art/sounds.py. All are CC0 (free for any use) from opengameart.org:
// crickets by Wolfgang_, waves by jasinski (shared by qubodup), birds by isaiah658, fire by PagDev. Thank you!
window.SOUNDS='''+json.dumps(OUT,separators=(',',':'))+';\n');print(os.path.getsize(os.path.dirname(os.path.abspath(__file__))+'/../sounds.js')//1024,'KB')
