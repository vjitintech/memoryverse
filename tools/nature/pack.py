from PIL import Image,ImageFilter
import numpy as np
o=Image.new('RGBA',(384*4,576*2));N=['pine','snowpine','oak','autumn','palm','fern','grass','cycad']
for i,n in enumerate(N):
    a=Image.open(f'/home/claude/nature/t_{n}.png');x=np.array(a).astype(float);A=x[...,3:]/255;rgb=x[...,:3]*(A>.3);w=(A>.3).astype(float)
    for r in(2,6,20,80):
        bl=np.stack([np.array(Image.fromarray((rgb[...,c]).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))) for c in range(3)],-1).astype(float);bw=np.array(Image.fromarray((w[...,0]*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(float)[...,None]/255;fill=(w<.5)&(bw>.02);rgb=np.where(fill,bl/np.maximum(bw,.02),rgb);w=np.where(fill,1,w)
    x[...,:3]=np.clip(rgb,0,255);o.paste(Image.fromarray(x.astype(np.uint8)),(384*(i%4),576*(i//4)))
o.save('/home/claude/nature/out/plants.webp',quality=86,exact=True,alpha_quality=90)
