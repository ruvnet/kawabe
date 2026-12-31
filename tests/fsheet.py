import sys
from PIL import Image
out,h,*names=sys.argv[1:]; h=int(h)
ims=[Image.open(f'out/{f}.png').convert('RGB') for f in names]
ims=[i.resize((int(i.width*h/i.height),h)) for i in ims]
o=Image.new('RGB',(sum(i.width for i in ims)+10*(len(ims)-1),h)); x=0
for i in ims: o.paste(i,(x,0)); x+=i.width+10
o.save('out/'+out); print(o.size)
