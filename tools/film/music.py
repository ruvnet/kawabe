# The game's daytime music (audio/country.mp3): plucked strings, no voice, in D, 80 to the minute, sixteen bars of three seconds that loop.  Bars start at .54 + 3n.
import subprocess,numpy as np
SR=48000; BAR=lambda n:.54+3*n                       # bar 0 D  1 Bm  2 G  3 A | 4 D  5 F#m  6 G  7 A | 8 Bm (the high phrase)  9 G  10 D  11 A | 12 G  13 Bm  14 G  15 A | and round to D
def day(W,start,length):
    r=subprocess.run(['ffmpeg','-v','error','-i',f'{W}/day.wav','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    x=np.frombuffer(r,'f4').reshape(-1,2).astype('f8'); a,b=int(.25*SR),int(48.25*SR); k=int(.03*SR); body=x[a:b].copy(); w=np.linspace(0,1,k)[:,None]; body[:k]=body[:k]*w+x[b:b+k]*(1-w)
    i=(int(round((start-.25)*SR))+np.arange(int(length*SR)))%len(body); return body[i]

# The night track (audio/night.mp3): slow flute and warm pads in G, crickets, no voice; the flute comes in at 1.7 5.2 7.9 12.7 15.7 19.8 25.7 28.7 31.8 36.7 41.7 45.7.  Loops from 47.23 to .25.
def night(W,start,length):
    r=subprocess.run(['ffmpeg','-v','error','-i',f'{W}/night.wav','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    x=np.frombuffer(r,'f4').reshape(-1,2).astype('f8'); a,b=int(.25*SR),int(47.23*SR); k=int(.5*SR); body=x[a:b].copy(); w=np.linspace(0,1,k)[:,None]; m=min(k,len(x)-b); body[:m]=body[:m]*w[:m]+x[b:b+m]*(1-w[:m])
    i=(int(round((start-.25)*SR))+np.arange(int(length*SR)))%len(body); return body[i]

# The film's song: The Wandering Bard, by rUv (his own recording, given for the film).  B flat, 107.67 to the minute: a beat is .5573 s, a bar 2.2291 s.  No voice in it.
# 3.54 the flute enters | 12.5 plucked strings alone | 65.77 first chorus, full band | 83.6 falls back | 139.29 second chorus, fuller | 160 falls away
BEAT=.55728; BARS=4*BEAT; IN,ONE,TWO=3.54,65.77,139.29
def bard(W,start,length):
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(max(0,start)),'-t',str(length),'-i',f'{W}/bard.wav','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    return np.frombuffer(r,'f4').reshape(-1,2).astype('f8').copy()
