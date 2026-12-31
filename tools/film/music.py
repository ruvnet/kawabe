# The game's daytime music (audio/country.mp3): plucked strings, no voice, in D, 80 to the minute, sixteen bars of three seconds that loop.  Bars start at .54 + 3n.
import subprocess,numpy as np
SR=48000; BAR=lambda n:.54+3*n                       # bar 0 D  1 Bm  2 G  3 A | 4 D  5 F#m  6 G  7 A | 8 Bm (the high phrase)  9 G  10 D  11 A | 12 G  13 Bm  14 G  15 A | and round to D
def day(W,start,length):
    r=subprocess.run(['ffmpeg','-v','error','-i',f'{W}/day.wav','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
    x=np.frombuffer(r,'f4').reshape(-1,2).astype('f8'); a,b=int(.25*SR),int(48.25*SR); k=int(.03*SR); body=x[a:b].copy(); w=np.linspace(0,1,k)[:,None]; body[:k]=body[:k]*w+x[b:b+k]*(1-w)
    i=(int(round((start-.25)*SR))+np.arange(int(length*SR)))%len(body); return body[i]
