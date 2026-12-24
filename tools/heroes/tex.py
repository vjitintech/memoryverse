import numpy as np,cv2
from scipy.spatial import cKDTree
S=1024;rng=np.random.default_rng(3);f=np.fft.fftfreq(S)*S;K=np.hypot(*np.meshgrid(f,f));K[0,0]=1
def spec(p,lo=1,hi=400,seed=0): n=np.fft.fft2(np.random.default_rng(seed).normal(size=(S,S)));a=np.fft.ifft2(n*K**-p*((K>=lo)&(K<=hi))).real;return (a-a.mean())/a.std()
def vor(n,seed):
    p=np.random.default_rng(seed).random((n,2))*S;q=np.concatenate([p+[i*S,j*S] for i in(-1,0,1) for j in(-1,0,1)]);g=np.stack(np.meshgrid(np.arange(S),np.arange(S)),-1).reshape(-1,2)+np.stack([spec(1.6,2,60,seed+5),spec(1.6,2,60,seed+6)],-1).reshape(-1,2)*7;d,i=cKDTree(q).query(g,k=2);return (d[:,1]-d[:,0]).reshape(S,S),(i[:,0]%n).reshape(S,S)
def out(name,h,alb,rough,k):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=np.dstack([-dx,dy,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True);ao=np.clip(1-(cv2.GaussianBlur(np.tile(h,(3,3)),(0,0),9)[S:2*S,S:2*S]-h)*.35,0,1)
    cv2.imwrite(f'out/{name}-a.jpg',np.uint8(np.clip(alb*ao[...,None],0,1)*255)[...,::-1],[1,84]);cv2.imwrite(f'out/{name}-n.jpg',np.uint8((n*.5+.5)*255)[...,::-1],[1,84]);cv2.imwrite(f'out/{name}-r.jpg',np.uint8(np.clip(np.dstack([ao,rough,rough*0]),0,1)*255)[...,::-1],[1,80])
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
e1,i1=vor(46,1);e2,i2=vor(420,2);e3,i3=vor(5200,3);b=spec(1.7,2,300,1);d=spec(1.1,8,500,2);tone=np.random.default_rng(9).random(46)[i1];crack=sm(0,7,e1);c2=sm(0,3.5,e2);peb=sm(1,6,e3)*(np.random.default_rng(4).random(5200)[i3]>.72)*sm(-.2,.7,b)
h=crack*2.2+c2*.55*(tone>.35)+b*.55+d*.16+peb*1.1;c=np.array([.43,.33,.27])*(1+.10*b+.09*d+.35*(tone-.5))[...,None];c=c*(.35+.65*crack)[...,None]*(.72+.28*c2)[...,None];c=c*(1-.5*peb[...,None])+np.array([.52,.46,.42])*(.7+.5*np.random.default_rng(8).random(5200)[i3])[...,None]*.5*peb[...,None]
out('ground',h,c,.86-.10*b*.5+.1*(1-crack),1.5)
import os;print({n:os.path.getsize('out/'+n)//1024 for n in os.listdir('out') if n.endswith('jpg')})
