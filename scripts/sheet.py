import sys,glob
from PIL import Image
fs=sys.argv[2:]; out=sys.argv[1]
ims=[Image.open(f).convert('RGB') for f in fs]
w=520; h=int(ims[0].height*w/ims[0].width)
ims=[i.resize((w,h)) for i in ims]
cols=3; rows=(len(ims)+cols-1)//cols
sh=Image.new('RGB',(cols*w,rows*h))
for k,im in enumerate(ims): sh.paste(im,((k%cols)*w,(k//cols)*h))
sh.save(out)
