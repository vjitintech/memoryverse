import numpy as np,json,struct,base64,sys
from scipy.spatial.transform import Rotation as R
def bvh(p):
    names=[];par=[];off=[];ch=[];st=[];L=open(p).read().split('\n');i=0
    while 'MOTION' not in L[i]:
        s=L[i].split()
        if s and s[0] in('ROOT','JOINT'): names.append(s[1]);par.append(st[-1] if st else -1);st.append(len(names)-1);off.append(0);ch.append([])
        elif s and s[0]=='End': st.append(-9)
        elif s and s[0]=='OFFSET' and st[-1]>=0: off[st[-1]]=[float(x) for x in s[1:]]
        elif s and s[0]=='CHANNELS': ch[st[-1]]=s[2:]
        elif s and s[0]=='}': st.pop()
        i+=1
    M=np.array([[float(x) for x in l.split()] for l in L[i+3:] if l.strip()]);W=[];c=0;pos=None;off=np.array(off)
    for j in range(len(names)):
        k=len(ch[j]);d=M[:,c:c+k];c+=k
        if k==6: pos=d[:,[ch[j].index(a+'position') for a in 'XYZ']];d=d[:,3:];o=ch[j][3:]
        else: o=ch[j]
        r=R.from_euler(''.join(x[0] for x in o),d,degrees=True);W.append(r if par[j]<0 else W[par[j]]*r)
    return names,par,off,W,pos
MAP=dict(pelvis='Hips',spine_01='LowerBack',spine_02='Spine',spine_03='Spine1',neck_01='Neck1',head='Head')
for a,b in(('l','Left'),('r','Right')): MAP.update({f'clavicle_{a}':b+'Shoulder',f'upperarm_{a}':b+'Arm',f'lowerarm_{a}':b+'ForeArm',f'hand_{a}':b+'Hand',f'thigh_{a}':b+'UpLeg',f'calf_{a}':b+'Leg',f'foot_{a}':b+'Foot',f'ball_{a}':b+'ToeBase'})
CH={'upperarm':'lowerarm','lowerarm':'hand','hand':'middle_01','thigh':'calf','calf':'foot','foot':'ball','clavicle':'upperarm'}
d=open('out/storm.glb','rb').read();n=struct.unpack('<I',d[12:16])[0];J=json.loads(d[20:20+n]);N=J['nodes'];ix={x['name']:i for i,x in enumerate(N)};P={}
def w(i,p):
    q=p+np.array(N[i].get('translation',[0,0,0]));P[N[i]['name']]=q;[w(k,q) for k in N[i].get('children',[])]
w(ix['Root'],np.zeros(3));PAR={N[k]['name']:x['name'] for x in N for k in x.get('children',[])};B=list(MAP)
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;return R.from_rotvec(v/ (np.linalg.norm(v)+1e-9)*np.arccos(np.clip(c,-1,1)))
def clip(f,a,b,loop=0,speed=1.,fps=30):
    names,par,off,W,pos=bvh(f'bvh/{f}.bvh');I=np.arange(int(a*120),int(b*120),120/fps*speed).astype(int);I=I[I<len(pos)];Wt={}
    fw=(W[0][I].apply([0,0,1])).mean(0);yaw=R.from_euler('y',-np.arctan2(fw[0],fw[2]))
    for t,s in MAP.items():
        j=names.index(s);A=R.identity();k=t[:-2]
        if k in CH:
            c=CH[k]+t[-2:];cs=[q for q in range(len(names)) if par[q]==j and np.linalg.norm(off[q])>.05]
            if k=='clavicle': A=R.identity()
            elif k=='hand': A=align(P['hand'+t[-2:]]-P['lowerarm'+t[-2:]],off[j])
            elif cs: A=align(P[c]-P[t],off[cs[0]])
        Wt[t]=yaw*W[j][I]*A
    q=np.stack([((Wt[PAR[t]].inv()*Wt[t]) if PAR[t] in Wt else Wt[t]).as_quat() for t in B],1);leg=sum(np.linalg.norm(off[names.index(x)]) for x in('LeftLeg','LeftFoot'));p=yaw.apply(pos[I])/leg;p[:,0]-=np.linspace(p[0,0],p[-1,0],len(p)) if loop else p[0,0];p[:,2]-=np.linspace(p[0,2],p[-1,2],len(p)) if loop else p[0,2]
    if loop:
        m=min(int(loop*fps),len(q)//3);q=q.copy();e=len(q)-m
        for k in range(m):
            t=(k+1)/(m+1);x=q[e+k];y=q[k];y=np.where((x*y).sum(1,keepdims=True)<0,-y,y);q[k]=x*(1-t)+y*t;p[k]=p[e+k]*(1-t)+p[k]*t
        q=q[:e];p=p[:e];q/=np.linalg.norm(q,axis=2,keepdims=True)
    for k in range(1,len(q)): s=np.where((q[k]*q[k-1]).sum(1,keepdims=True)<0,-1,1);q[k]*=s
    return q,p
def info(f):
    names,par,off,W,pos=bvh(f'bvh/{f}.bvh');pt={}
    for j in range(len(names)): pt[j]=pos*0 if par[j]<0 else pt[par[j]]+W[par[j]].apply(off[j])
    h=max(('LeftHand','RightHand'),key=lambda n:np.abs(np.diff(pt[names.index(n)],axis=0)).sum());g=np.linalg.norm(np.diff(pt[names.index('RightHand')][::12],axis=0),axis=1)+np.linalg.norm(np.diff(pt[names.index('LeftHand')][::12],axis=0),axis=1)
    return len(pos)/120,g,pos
if __name__=='__main__':
    for f in sys.argv[1:]:
        T,g,pos=info(f);sp=np.linalg.norm(np.diff(pos[::60,[0,2]],axis=0),axis=1)*2;print(f,round(T,1),'hands/0.5s',np.add.reduceat(g,np.arange(0,len(g),5)).round(0).astype(int)[:60].tolist(),'root',sp.round(0).astype(int)[:40].tolist())
