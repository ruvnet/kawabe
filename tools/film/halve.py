# A fragmented MP4 cut in two at a fragment, both halves given the header.   halve.py in.mp4 out   ->  out-1.mp4, out-2.mp4
import sys,struct
b=open(sys.argv[1],'rb').read(); at=0; head=b''; frags=[]; cur=b''
while at<len(b):
    n,t=struct.unpack('>I4s',b[at:at+8]); n=n or len(b)-at; x=b[at:at+n]; at+=n
    if t in(b'ftyp',b'moov'): head+=x
    elif t==b'mfra': pass
    else:
        cur+=x
        if t==b'mdat': frags.append(cur); cur=b''
tot=sum(map(len,frags)); a=b''; i=0
while len(a)<tot/2: a+=frags[i]; i+=1
open(sys.argv[2]+'-1.mp4','wb').write(head+a); open(sys.argv[2]+'-2.mp4','wb').write(head+b''.join(frags[i:]))
