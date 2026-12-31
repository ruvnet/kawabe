# joins the three pictures prep.py makes of one villager (front, back, face)
import sys; from PIL import Image
for n in sys.argv[1:]:
    im=[Image.open(f'/home/claude/w/npc/out/{n}_shot_{i}.png').convert('RGB') for i in range(3)]; o=Image.new('RGB',(sum(a.width for a in im),im[0].height)); x=0
    for a in im: o.paste(a,(x,0)); x+=a.width
    o.save(f'/home/claude/w/npc/out/{n}_shot.png')
