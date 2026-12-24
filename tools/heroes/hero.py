import sys,ctypes,gzip,struct,base64,cv2;sys.path.insert(0,'/home/claude/assets')
from base import *
A='/home/claude/assets/';L=ctypes.CDLL(A+'raster.so');fp=lambda a:a.ctypes.data_as(ctypes.POINTER(ctypes.c_float));up=lambda a:a.ctypes.data_as(ctypes.POINTER(ctypes.c_ubyte))
V0,T0,F,FT,G=load_obj(D+'3dobjs/base.obj');M=A+'mpfb/src/mpfb/data/'
rig=json.load(open(M+'rigs/standard/rig.game_engine.json'));W0=json.load(open(M+'rigs/standard/weights.game_engine.json'))['weights'];VG=json.load(open(M+'mesh_metadata/basemesh_vertex_groups.json'))
mask=lambda n:set(int(k) for k in json.load(gzip.open(M+f'uv_layers/{n}.json.gz','rt')))
LIPS,SCALP,LIDS=mask('lips_solid'),mask('scalp_solid'),mask('eyelids_solid')
ORDER=[];
def walk(b):
    ORDER.append(b);[walk(k) for k in sorted(rig) if rig[k]['parent']==b]
walk('Root');BI={b:i for i,b in enumerate(ORDER)}
WT=np.zeros((len(V0),len(ORDER)),np.float32)
for b,l in W0.items():
    for i,w in l: WT[int(i),BI[b]]=w
def tri(faces): return np.array([t for f in faces for t in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])])
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def fbm(P,s,o=4):
    P=np.ascontiguousarray(P,np.float32);r=np.zeros(len(P),np.float32);a=.5
    for k in range(o):
        t=np.empty(len(P),np.float32);L.noise(ctypes.c_long(len(P)),fp(P),ctypes.c_float(s*2**k),fp(t));r+=a*t;a*=.5
    return r/(1-.5**o)
bodyF=[i for i in range(len(F)) if G[i]=='body']
def grid(S):
    q=A+f'grid{S}.npz'
    if os.path.exists(q): z=np.load(q);return z['o'],z['c']
    n=np.zeros_like(V0)
    f=np.array([F[i] for i in bodyF]);fn=np.cross(V0[f[:,1]]-V0[f[:,0]],V0[f[:,3]]-V0[f[:,0]])
    for k in range(4): np.add.at(n,f[:,k],fn)
    n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    lab=np.array([[i in LIPS,i in SCALP,i in LIDS] for i in bodyF],np.float32)
    uv=[];at=[]
    for j,i in enumerate(bodyF):
        for t in ((0,1,2),(0,2,3)):
            for k in t: uv.append(T0[FT[i][k]]);at.append(np.r_[V0[F[i][k]],n[F[i][k]],lab[j]])
    uv=np.array(uv,np.float32);at=np.array(at,np.float32);o=np.zeros((S*S,9),np.float32);c=np.zeros(S*S,np.uint8);L.raster(len(uv)//3,fp(uv),fp(at),9,S,fp(o),up(c));np.savez(q,o=o,c=c);return o,c
def macro(V,age,g,mus,wei,race,hgt):
    ages={'child':0,'young':0,'old':0}
    if age<18: k=(age-11)/7 if age>11 else 0;ages['child']=1-k;ages['young']=k
    elif age<30: ages['young']=1
    else: k=min(1,(age-30)/45);ages['old']=k;ages['young']=1-k
    axis=lambda v,n:{'min'+n:max(0,1-2*v),'average'+n:1-abs(2*v-1),'max'+n:max(0,2*v-1)}
    for a,x in ages.items():
        if not x: continue
        for r,y in race.items(): apply(V,f'macrodetails/{r}-{g}-{a}',x*y)
        for m,p in axis(mus,'muscle').items():
            for w,q in axis(wei,'weight').items():
                if x*p*q>0:
                    apply(V,f'macrodetails/universal-{g}-{a}-{m}-{w}',x*p*q);apply(V,f'macrodetails/height/{g}-{a}-{m}-{w}-{"max" if hgt>.5 else "min"}height',x*p*q*abs(2*hgt-1));apply(V,f'macrodetails/proportions/{g}-{a}-{m}-{w}-idealproportions',x*p*q*.6)
def normals(P,I):
    n=np.zeros_like(P);f=P[I];c=np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0])
    for k in range(3): np.add.at(n,I[:,k],c)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def jpg(im,q): return cv2.imencode('.jpg',im,[cv2.IMWRITE_JPEG_QUALITY,q])[1].tobytes()
def srgb(c): return np.array(c,np.float32)/255
class GLB:
    def __init__(s): s.b=b'';s.j=dict(asset=dict(version='2.0',generator='MemoryVerse'),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],materials=[],textures=[],images=[],samplers=[dict(magFilter=9729,minFilter=9987)],accessors=[],bufferViews=[],skins=[])
    def view(s,d,t=None):
        s.b+=b'\0'*(-len(s.b)%4);v=dict(buffer=0,byteOffset=len(s.b),byteLength=len(d));t and v.update(target=t);s.b+=d;s.j['bufferViews'].append(v);return len(s.j['bufferViews'])-1
    def acc(s,a,ty,t=None,norm=False):
        a=np.ascontiguousarray(a);c={np.dtype('f4'):5126,np.dtype('u2'):5123,np.dtype('u4'):5125,np.dtype('u1'):5121}[a.dtype];d=dict(bufferView=s.view(a.tobytes(),t),componentType=c,count=len(a) if ty!='SCALAR' else a.size,type=ty)
        if norm: d['normalized']=True
        if ty=='VEC3': d.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        s.j['accessors'].append(d);return len(s.j['accessors'])-1
    def sparse(s,a):
        i=np.nonzero(np.abs(a).max(1)>1e-5)[0]
        if not len(i): i=np.array([0])
        iv=s.view(i.astype('u2').tobytes());vv=s.view(a[i].astype('f4').tobytes());s.j['accessors'].append(dict(componentType=5126,count=len(a),type='VEC3',min=np.minimum(a.min(0),0).tolist(),max=np.maximum(a.max(0),0).tolist(),sparse=dict(count=len(i),indices=dict(bufferView=iv,componentType=5123),values=dict(bufferView=vv))));return len(s.j['accessors'])-1
    def tex(s,d,m='image/jpeg'): s.j['images'].append(dict(bufferView=s.view(d),mimeType=m));s.j['textures'].append(dict(source=len(s.j['images'])-1,sampler=0));return dict(index=len(s.j['textures'])-1)
    def save(s,p):
        s.b+=b'\0'*(-len(s.b)%4);s.j['buffers']=[dict(byteLength=len(s.b))];s.j={k:v for k,v in s.j.items() if v or k=='scene'};j=json.dumps(s.j,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(p,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(s.b))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(s.b),0x004E4942)+s.b)
EYE=np.array([.31,7.29,1.25])
def brow_y(x): # reference curve of the eyebrow
    x=np.abs(x);return 7.485+.085*np.sin(np.clip((x-.10)/.52,0,1)*2.3)-.03*sm(.42,.62,x)
def paint(h,S=2048):
    o,c=grid(S);P=o[:,:3].copy();N=o[:,3:6];lips,scalp,lids=(cv2.GaussianBlur(o[:,6+k].reshape(S,S),(0,0),s).ravel() for k,s in ((0,3),(1,14),(2,6)));x,y,z=P.T;ax=np.abs(x);rng=np.random.default_rng(h['seed']);old=h.get('old',0)
    lips=cv2.GaussianBlur(cv2.erode((o[:,6]>.5).reshape(S,S).astype(np.float32),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*int(S*h.get('lipin',.0048))+1,)*2)),(0,0),S*.0022).ravel()
    head=y>5.6;C=np.empty((S*S,3),np.float32);tone=srgb(h['skin']);C[:]=tone
    n1=fbm(P,3.2);n2=fbm(P,14,3);n3=fbm(P,60,2);C*=(1+.16*(n1-.5)+.10*(n2-.5)+.07*(n3-.5))[:,None]
    def tint(m,col,a): C[:]=C*(1-(m*a)[:,None])+C*np.array(col,np.float32)*(m*a)[:,None]
    g=lambda cx,cy,cz,r:np.exp(-(((ax-cx)/r)**2+((y-cy)/r)**2+((z-cz)/(r*1.6))**2))
    tint(g(.50,6.98,1.15,.30),(1.05,.88,.84),.45);tint(g(0,7.02,1.66,.17),(1.05,.88,.84),.55);tint(g(.86,7.1,.4,.35),(1.08,.84,.80),.7) # cheeks, nose, ears
    tint(g(.31,7.10,1.3,.19)+.6*g(.31,7.45,1.25,.16),(.80,.72,.72),.65+.3*old);tint(g(0,6.42,1.4,.3)*(z>.8),(1.02,.95,.93),.5)
    if h.get('beard'): b=sm(.5,.9,z)*sm(7.02,6.72,y)*sm(6.0,6.5,y)*(1-lips)+.8*g(0,6.86,1.55,.17);tint(np.clip(b,0,1)*(.7+.9*(n3-.5)),h['beard'],.55)
    lc=srgb(h['lips']);lt=(1+.25*(fbm(P*[9,1.4,2],6,2)-.5))[:,None];lm=np.clip(lips*1.1,0,1)[:,None]*.72;C[:]=C*(1-lm)+lc*lt*lm
    seam=np.exp(-((y-6.735)/.012)**2)*(z>1.2)*(ax<.33);tint(seam*np.clip(lips*2,0,1),(.45,.36,.36),.6)
    tint(np.clip(lids,0,1)*(z>.9),(.93,.86,.85),.6)
    if h.get('kajal'): r=np.hypot((ax-.31)/1.35,(y-7.285));tint(np.exp(-((r-.098)/.013)**2)*(z>.9),(.25,.2,.2),.6)
    hl=h.get('hairline',8.02)-.42*sm(.42,.72,ax)+.03*(n2-.5)*4;hy=sm(.15,.85,scalp)*np.clip(sm(hl-.05,hl+.07,y)+sm(.72,.55,z),0,1);tint(hy,h['roots'],.9)
    H=C.reshape(S,S,3).copy()
    # eyebrow hairs, drawn one by one
    im=np.uint8(np.clip(H,0,1)*255);cov=c.reshape(S,S);R=np.nonzero((z>1.0)&(ax>.09)&(ax<.555)&(np.abs(y-brow_y(x))<.043*(1.1-.8*sm(.34,.55,ax))*h.get('brow',1))&(c>0))[0]
    uvx=lambda q:np.array([q%S,q//S]);px=np.zeros((S,S),np.float32)
    if len(R):
        # local UV gradient of +x and +y, so strokes follow the skin
        X=x.reshape(S,S);Y=y.reshape(S,S)
        for q in rng.choice(R,int(360*h.get('brow',1))):
            u,v=q%S,q//S;J=np.array([[X[v,u+2]-X[v,u-2],X[v+2,u]-X[v-2,u]],[Y[v,u+2]-Y[v,u-2],Y[v+2,u]-Y[v-2,u]]])/4
            if abs(np.linalg.det(J))<1e-9: continue
            sx=np.sign(x[q]);up_=.75-.95*sm(.12,.5,ax[q]);d=np.array([sx,up_+rng.normal()*.12]);d=d/np.linalg.norm(d)*rng.uniform(.05,.10);e=np.linalg.solve(J,d)
            if np.hypot(*e)<40: cv2.line(px,(int(u*8),int(v*8)),(int((u+e[0])*8),int((v+e[1])*8)),1.,1,cv2.LINE_AA,3)
    px=np.clip(cv2.GaussianBlur(px,(0,0),.9)*1.0,0,1)[...,None]*.62;H=H*(1-px)+srgb(h['browc'])*px
    height=(.6*(fbm(P,95,2)-.5)+.2*(n2-.5))*.0038
    if old:
        cr=np.zeros(S*S,np.float32)
        for k,yy in enumerate((7.78,7.92,8.06)): cr+=np.exp(-((y-yy-.03*np.sin(x*5+k)-.07*(n1-.5))/.024)**2)*(ax<.55)*(z>.8)
        for k in range(4): a=-.5+k*.33;cr+=.8*np.exp(-(((y-7.27)-(ax-.60)*a)/.02)**2)*sm(.60,.66,ax)*sm(.86,.74,ax)*(z>.6)
        cr+=1.3*np.exp(-((ax-.27-.24*sm(7.0,6.55,y))/.04)**2)*sm(6.52,6.7,y)*sm(7.05,6.92,y)*(z>.9);cr*=.55+.9*(fbm(P,6,2)-.3);height-=cr*.011*old;H*=(1-.13*old*np.clip(cr,0,1)).reshape(S,S,1)
        sp=sm(.70,.80,fbm(P+9,5.5,2));H*=(1-.16*old*sp*head).reshape(S,S,1)
    rough=.50-.10*g(0,7.1,1.6,.3)-.08*g(0,7.9,1.2,.4)-.14*lips+.06*(n2-.5);metal=np.zeros_like(rough);glow=np.zeros(S*S,np.float32)
    # ---- suit, painted on the reference body so every size wears it the same way
    collar=6.02-.10*sm(.0,.9,z);suit=(y<collar)|(ax>3.35);b1,b2,ac=(srgb(h[k]) for k in ('suit','suit2','accent'));q=np.empty_like(C);q[:]=b1
    torso=ax<1.15+.12*(y-2);side=sm(.62,.70,ax-.10*np.cos((y-2.6)*1.3))*(ax<1.9)*(y<5.0)*(y>-.6)
    arm=(ax>1.75);armline=np.abs(N[:,1]);leg=y<-.6;legside=sm(.35,.5,np.abs(N[:,0]))*leg
    two=np.clip(side+legside*(np.sign(N[:,0])==np.sign(x))+arm*sm(.1,.3,-N[:,2]),0,1);q=q*(1-two[:,None])+b2*two[:,None]
    edge=np.exp(-((side-.5)/.22)**2)*(side>.02)*(side<.98)
    seams=[np.abs(y-4.95+.10*ax)*(~arm)+arm*9,np.abs(y-1.55-.25*np.cos(ax*2)),np.abs(y+2.6),np.abs(y+3.35),np.abs(ax-2.35),np.abs(ax-3.0)];sd=np.minimum.reduce(seams);groove=np.exp(-(sd/.028)**2)
    weave=np.sin((x+y)*150)*np.sin((x-y+z)*150);hexa=sm(.45,.6,fbm(P*[1,1,1],9,2));wear=sm(.52,.75,fbm(P,7,4))
    q*=(1+.07*weave+.14*(n1-.5)-.12*wear)[:,None];q*=(1-.55*groove)[:,None]
    gl=np.exp(-((ax-.86-.16*np.cos((y-2.6)*1.3))/.022)**2)*(y>.9)*(y<4.6)*(~arm)*(z>-.4)+np.exp(-((armline-.0)/.05)**2)*(ax>2.0)*(ax<3.9)*(N[:,2]>0)*.0;gl=np.clip(gl+np.exp(-((np.abs(N[:,0])-.99)/.006)**2)*leg*(y>-5.4)*.0,0,1)
    q=q*(1-gl[:,None])+ac*gl[:,None];glow=gl*suit
    glove=ax>3.55;q[glove]=(b2*.75*(1+.25*(n2[glove]-.5))[:,None]);cuff=np.exp(-((ax-3.55)/.05)**2);q=q*(1-cuff[:,None]*.9)+ac*.8*cuff[:,None]*.9
    r2=.46+.10*(n2-.5)+.16*wear-.12*two+.18*glove;m2=.28*(1-glove)*(1-two*.5)
    s=suit[:,None];H=H.reshape(-1,3)*(1-s)+q*s;rough=np.where(suit,r2,rough);metal=np.where(suit,m2,metal);height=np.where(suit,.0011*weave*(1-glove)-.022*groove+.004*(n2-.5),height)
    cv=c.reshape(S,S)
    def bleed(a):
        a=a.reshape(S,S,-1).astype(np.float32);m=cv.astype(np.float32);d=cv2.dilate(m,np.ones((3,3)));b=a*m[...,None];w=m.copy()
        for k in (3,9,27): bb=cv2.blur(b,(k,k)).reshape(S,S,-1);ww=cv2.blur(w,(k,k));f=(w==0)&(ww>0);b[f]=bb[f]/ww[f][:,None];w[f]=1
        return b
    alb=np.uint8(np.clip(bleed(H),0,1)*255)[...,::-1]
    hh=bleed(height)[...,0]; # height (dm) -> tangent normals; texel size from the UV Jacobian
    pos=bleed(P);du=np.linalg.norm(np.gradient(pos,axis=1),axis=2)+1e-4;dv=np.linalg.norm(np.gradient(pos,axis=0),axis=2)+1e-4;nx=-np.gradient(hh,axis=1)/np.clip(du,.0008,.02);ny=np.gradient(hh,axis=0)/np.clip(dv,.0008,.02);nn=np.stack([nx,ny,np.ones_like(nx)],2);nn/=np.linalg.norm(nn,axis=2,keepdims=True)
    nm=np.uint8((nn*.5+.5)*255)[...,::-1];orm=np.stack([bleed(np.ones(S*S)) [...,0],bleed(rough)[...,0],bleed(metal)[...,0]],2);orm=np.uint8(np.clip(orm,0,1)*255)[...,::-1];em=np.uint8(np.clip(bleed(glow)[...,0],0,1)*255)
    return alb,nm,cv2.resize(orm,(S//2,S//2),interpolation=cv2.INTER_AREA),cv2.resize(em,(S//2,S//2),interpolation=cv2.INTER_AREA)

# ---------------------------------------------------------------- mesh parts
TI=[i for i in range(len(F)) if G[i]=='helper-tights']
def adj(faces,n):
    e=set()
    for f in faces:
        for a,b in zip(f,f[1:]+f[:1]): e.add((min(a,b),max(a,b)))
    return np.array(list(e))
def smooth(P,E,it,k=.5,lock=None):
    P=P.copy();d=np.zeros(len(P));np.add.at(d,E[:,0],1);np.add.at(d,E[:,1],1);d=np.maximum(d,1)[:,None]
    for _ in range(it):
        s=np.zeros_like(P);np.add.at(s,E[:,0],P[E[:,1]]);np.add.at(s,E[:,1],P[E[:,0]]);Q=P+k*(s/d-P)
        if lock is not None: Q[lock]=P[lock]
        P=Q
    return P
def top(w):
    i=np.argsort(-w,1)[:,:4];v=np.take_along_axis(w,i,1);v=v/(v.sum(1,keepdims=True)+1e-9);q=np.round(v*255).astype(int);q[:,0]+=255-q.sum(1);return i.astype('u1'),q.astype('u1')
def split(A,I):
    """one round of midpoint subdivision for vertex attributes A and triangles I"""
    key={};A=list(A);R=[]
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in key: key[k]=len(A);A.append((A[a]+A[b])/2)
        return key[k]
    for a,b,c in I: ab,bc,ca=mid(a,b),mid(b,c),mid(c,a);R+=[(a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca)]
    return np.array(A),np.array(R)
def shell(V,name,field,th,E,it,tree,clear=.035):
    """A piece of armour: the suit layer where field(reference position)>0, smoothed, lifted clear of the body, with a turned-in lip"""
    fs=[F[i] for i in TI if max(field(V0[v]) for v in F[i])>-.35];ids=sorted({v for f in fs for v in f});m={v:k for k,v in enumerate(ids)};I=np.array([[m[f[a]] for a in t] for f in fs for t in ((0,1,2),(0,2,3))]);A_=np.c_[smooth(V,E,it)[ids],V0[ids],WT[ids]]
    A_,I=split(A_,I);A_,I=split(A_,I);fv=np.array([field(p) for p in A_[:,3:6]]);key={};out=[];R=[];rim=[]
    def pt(i):
        if ('v',i) not in key: key[('v',i)]=len(out);out.append(A_[i])
        return key[('v',i)]
    def cut(i,j):
        k=(min(i,j),max(i,j))
        if k not in key: t=fv[k[0]]/(fv[k[0]]-fv[k[1]]);key[k]=len(out);out.append(A_[k[0]]*(1-t)+A_[k[1]]*t)
        return key[k]
    for T in I:
        ins=[fv[v]>0 for v in T];n=sum(ins)
        if n==3: R.append([pt(v) for v in T])
        elif n: 
            k=ins.index(True) if n==1 else ins.index(False);a,b,c=T[k],T[(k+1)%3],T[(k+2)%3]
            if n==1: p,q=cut(a,b),cut(a,c);R.append([pt(a),p,q]);rim.append((p,q))
            else: p,q=cut(a,b),cut(a,c);R+=[[p,pt(b),pt(c)],[p,pt(c),q]];rim.append((q,p))
    O=np.array(out);R=np.array(R);P=O[:,:3];n=normals(P,R);P=P+n*th
    d,i=tree[0].query(P,k=6);gap=np.min(np.einsum('ijk,ijk->ij',P[:,None]-tree[1][i],tree[2][i]),1);P=P+n*np.clip(clear-gap,0,.3)[:,None];ee=np.unique(np.sort(np.r_[R[:,:2],R[:,1:],R[:,[0,2]]],1),axis=0);P=smooth(P,ee,3,.4);rv=sorted({a for e in rim for a in e});nr=np.ones(len(P),bool);nr[rv]=False;P=smooth(P,np.array(rim),14,.5,nr);P=smooth(P,ee,3,.45,~nr);dist=np.min(np.linalg.norm(P[:,None]-P[rv][None],axis=2),1);k=len(P);r2={v:k+j for j,v in enumerate(rv)}
    return dict(P=np.r_[P,P[rv]-n[rv]*(th+.10)],I=np.r_[R,np.array([t for a,b in rim for t in ((b,a,r2[a]),(b,r2[a],r2[b]))])],w=np.r_[O[:,6:],O[rv,6:]],ref=np.r_[O[:,3:6],O[rv,3:6]],d=np.r_[dist,np.zeros(len(rv))-.02],name=name)
def body(V):
    keep=[i for i in bodyF if V0[F[i]][:,1].max()>-5.75];key={};P=[];uv=[];I=[];src=[]
    for i in keep:
        q=[]
        for v,t in zip(F[i],FT[i]):
            if (v,t) not in key: key[(v,t)]=len(src);src.append(v);uv.append(T0[t])
            q.append(key[(v,t)])
        I+=[(q[0],q[1],q[2]),(q[0],q[2],q[3])]
    src=np.array(src);uv=np.array(uv);uv[:,1]=1-uv[:,1];return src,uv,np.array(I)
def eyes(V,h):
    vs=[];uv=[];fs=[];txt=open(D+'eyes/high-poly/high-poly.mhclo').read().split('\n');k=[j for j,l in enumerate(txt) if l.startswith('verts')][0]+1;sc={}
    for l in txt:
        s=l.split()
        if len(s)==4 and s[0] in('x_scale','y_scale','z_scale'): sc['xyz'.index(s[0][0])]=abs(V[int(s[1])]-V[int(s[2])]).__getitem__('xyz'.index(s[0][0]))/float(s[3])
    P=[]
    for l in txt[k:]:
        s=l.split()
        if len(s)==9: a=[int(x) for x in s[:3]];b=[float(x) for x in s[3:6]];o=[float(x) for x in s[6:]];P.append(sum(V[a[j]]*b[j] for j in range(3))+np.array([o[j]*sc.get(j,1) for j in range(3)]))
        elif len(s)==1 and s[0].isdigit(): P.append(V[int(s[0])].copy())
        elif s: break
    v,t,f,ft,g=load_obj(D+'eyes/high-poly/high-poly.obj');P=np.array(P);key={};src=[];U=[];I=[]
    for q,r in zip(f,ft):
        z=[]
        for a,b in zip(q,r):
            if (a,b) not in key: key[(a,b)]=len(src);src.append(a);U.append(t[b])
            z.append(key[(a,b)])
        I+=[(z[0],z[j],z[j+1]) for j in range(1,len(z)-1)] if not (U[z[0]][0]>.86 and U[z[0]][1]<.14) else []
    U=np.array(U);U[:,1]=1-U[:,1];return P[src],U,np.array(I)
def helper(V,names):
    fs=[F[i] for i in range(len(F)) if G[i] in names];ids=sorted({v for f in fs for v in f});m={v:k for k,v in enumerate(ids)};return np.array(ids),np.array([[m[q[a]] for a in t] for q in fs for t in ((0,1,2),(0,2,3))])
def scalpfaces(): return [i for i in bodyF if i in SCALP]
def hair(V,h,rng):
    """Ribbons of strands, each grown over the skull and pushed out of it"""
    st=h['hair'];n=np.zeros_like(V);f=np.array([F[i] for i in bodyF]);c=np.cross(V[f[:,2]]-V[f[:,0]],V[f[:,3]]-V[f[:,1]])
    for k in range(4): np.add.at(n,f[:,k],c)
    n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    hv=np.unique(f[(V0[f].mean(1)[:,1]>6.6)]);from scipy.spatial import cKDTree;tree=cKDTree(V[hv]);HV=V[hv];HN=n[hv]
    top_=V[V0[:,1].argmax()] if 0 else V[hv][V[hv][:,1].argmax()];s=(V[hv][:,1].max()-V[hv][:,1].min())/1.9;cx=V[hv].mean(0)
    fs=scalpfaces();a=np.array([np.linalg.norm(np.cross(V[F[i][1]]-V[F[i][0]],V[F[i][3]]-V[F[i][0]])) for i in fs]);hl=h.get('hairline',8.02)
    def ok(r): return (r[2]<.62) or r[1]>hl-.42*float(sm(.42,.72,abs(r[0])))
    P=[];UV=[];I=[];Cc=[];TL=[];cnt=0;out=0
    def ribbon(pts,wid,nor,shade,taper=.25):
        nonlocal cnt
        m=len(pts);t=np.gradient(pts,axis=0);t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9;sd=np.cross(t,nor);sd/=np.linalg.norm(sd,axis=1,keepdims=True)+1e-9;col=rng.integers(0,8)/8;til=rng.normal(size=3)*.30
        for j in range(m):
            u=j/(m-1);w=wid*(1-(1-taper)*u**2)*(.55+.45*min(1,u*6))
            for sgn,uu in((-1,0),(1,1)): P.append(pts[j]+sd[j]*w*sgn*.5);UV.append((col+uu/8,u));TL.append(til);Cc.append(shade*(.55+.45*min(1,u*2.2)))
        for j in range(m-1): b=cnt+j*2;I.extend([(b,b+1,b+2),(b+1,b+3,b+2)])
        cnt+=2*m
    def push(p,lift):
        d,i=tree.query(p);v=p-HV[i];o=v@HN[i]
        return p+HN[i]*(lift-o) if o<lift else p
    tie=cx+np.array([0,.62,-1.02])*s if st=='pony' else cx+np.array([0,.30,-1.12])*s
    N=h.get('strands',1700)
    while out<N:
        i=fs[rng.choice(len(fs),p=a/a.sum())];b=rng.dirichlet([1]*4);r=b@V0[F[i]]
        if not ok(r): continue
        out+=1;p=b@V[F[i]];nn=b@n[F[i]];nn/=np.linalg.norm(nn);lay=rng.random();lift=(.02+.075*lay)*s;pts=[p.copy()];sg=np.sign(r[0]) or 1;front=float(sm(.3,1.2,r[2]));shade=np.float32(rng.uniform(.75,1.2));g=np.array([0,-1,0.])
        if st in('short','messy','grey'):
            Ln=h.get('len',.55)*s*rng.uniform(.75,1.2)*(1+.35*front*(r[1]>7.9))*(.55+.45*float(sm(6.9,7.9,r[1])));m=6;part=np.array([sg*.45,.10,-.6]) if st=='grey' else np.array([.55 if front>.3 else sg*.15,.28*front,-.6]);d=nn*.38+part*.8
            if st=='messy': d+=rng.normal(size=3)*.35
            for j in range(m): d=d*.8+(g*.30+part*.25)*(.5 if st!='messy' else .35);d/=np.linalg.norm(d);p=push(p+d*Ln/m,lift*(1+.8*np.sin(3.1*(j+1)/m)*(1.6 if st=='messy' else 1)));pts.append(p.copy())
            wid=.10*s
        elif st in('pony','bun'):
            m=7;q0=p.copy()
            for j in range(m): u=(j+1)/m;p=push(q0*(1-u)+tie*u,lift*(1-.4*u));pts.append(p.copy())
            wid=.12*s
        else: # long / bob, parted in the middle
            Ln=h.get('len',2.4)*s*rng.uniform(.88,1.06);m=10;d=np.array([sg*1.0,.25,-.30-.25*front]);ear=0
            for j in range(m):
                d=d*.72+g*.42+np.array([sg*.05,0,-.05]);d/=np.linalg.norm(d);p=p+d*Ln/m
                if p[1]>V[hv][:,1].min(): p=push(p,lift+.03*s)
                else: p[0]+=(-sg*.012+rng.normal()*.012)*s
                if front>.2 and p[1]<cx[1]+.35*s and p[2]>cx[2]+.35*s: p[2]-=.07*s # tucked back from the face
                if p[1]<cx[1]-.75*s: p[2]=min(p[2],cx[2]+.05*s) if abs(p[0])<.75*s else p[2]
                pts.append(p.copy())
            wid=.12*s
        ribbon(np.array(pts),wid*rng.uniform(.8,1.25),np.broadcast_to(nn,(len(pts),3)),shade)
    if st=='pony':
        for k in range(260):
            a_=rng.uniform(0,6.28);r=np.sqrt(rng.random())*.17*s;o=np.array([np.cos(a_)*r,np.sin(a_)*r,0]);p=tie+o*.5;pts=[p.copy()];d=np.array([0,.45,-1.])+o*2;Ln=2.3*s*rng.uniform(.8,1.1)
            for j in range(12): d=d*.8+g*.32;d/=np.linalg.norm(d);p=p+d*Ln/12+o*.10*np.sin(j*.5);pts.append(p.copy())
            ribbon(np.array(pts),.12*s,np.broadcast_to(np.r_[o[:2],.3]/.35,(13,3)),np.float32(rng.uniform(.8,1.2)))
    if st=='bun':
        for k in range(170):
            a_=rng.uniform(0,6.28);ti=rng.uniform(-.9,.9);R=.36*s;c0=tie+np.array([0,0,-.16*s]);pts=[c0+R*np.array([np.cos(a_+u)*np.cos(ti*np.cos(u)),np.sin(a_+u)*np.cos(ti*np.cos(u)),.8*np.sin(ti*np.cos(u))]) for u in np.linspace(0,2.2,8)];pts=np.array(pts);nn=pts-c0;ribbon(pts,.13*s,nn/np.linalg.norm(nn,axis=1,keepdims=True),np.float32(rng.uniform(.8,1.2)),.8)
    if h.get('beardcards'):
        bf=[i for i in bodyF if (lambda c:c[2]>.55 and 6.0<c[1]<6.85+.0*c[0] and not(abs(c[0])<.36 and 6.56<c[1]) and c[1]<6.55+.75*abs(c[0]))(V0[F[i]].mean(0))]+[i for i in bodyF if (lambda c:c[2]>1.3 and 6.84<c[1]<6.93 and abs(c[0])<.36)(V0[F[i]].mean(0))]
        for k in range(h['beardcards']):
            i=bf[rng.integers(len(bf))];b=rng.dirichlet([1]*4);p=b@V[F[i]];nn=b@n[F[i]];nn/=np.linalg.norm(nn);d=nn*.5+g*.8;pts=[p.copy()];up_=V0[F[i]].mean(0)[1]>6.8;Ln=(.13 if up_ else .30)*s*rng.uniform(.7,1.2)
            if up_: d=np.array([np.sign(p[0])*.6,-.6,.35])
            for j in range(4): d=d*.85+g*.2;d/=np.linalg.norm(d);p=p+d*Ln/4;pts.append(p.copy())
            ribbon(np.array(pts),.075*s,np.broadcast_to(nn,(5,3)),np.float32(rng.uniform(.85,1.25)))
    return np.array(P),np.array(UV),np.array(I),np.array(Cc),np.array(TL),s
def strandtex(S=512):
    rng=np.random.default_rng(5);im=np.zeros((S*2,S*2,2),np.float32);cw=S*2/8
    for c in range(8):
        for k in range(26):
            x0=(c+.5+rng.normal()*.19)*cw;x0=np.clip(x0,(c+.10)*cw,(c+.9)*cw);e=rng.uniform(.6,1);amp=rng.normal()*cw*.05;ph=rng.uniform(0,6);b=rng.uniform(.5,1);pt=[(x0+amp*np.sin(ph+y*4),y*S*2) for y in np.linspace(0,e,30)]
            for a,bb,j in zip(pt,pt[1:],range(30)):
                w=2.6*(1-(j/29)**2*.8);l=np.zeros(1);t=im[...,0]
                cv2.line(im,(int(a[0]*8),int(a[1]*8)),(int(bb[0]*8),int(bb[1]*8)),(1.,float(b)),max(1,int(round(w))),cv2.LINE_AA,3)
    im=cv2.resize(im,(S,S),interpolation=cv2.INTER_AREA);a=np.clip(im[...,0]*1.3,0,1);v=np.where(a>.02,im[...,1]/np.maximum(im[...,0],.02),.7);v=np.clip(v,.4,1);return cv2.imencode('.png',np.uint8(np.dstack([v,v,v,a])*255))[1].tobytes()
def goodgear(ps,h,S=512):
    """Texture strip for armour: across = distance from the edge, down = kind of piece"""
    return None
def build(name,h):
    rng=np.random.default_rng(h['seed']);V=V0.copy();macro(V,h['age'],h['sex'],h['mus'],h['wei'],h.get('race',dict(asian=.35,african=.2,caucasian=.45)),h['hgt'])
    for t,w in h.get('shape',{}).items(): apply(V,t,w)
    E=adj([F[i] for i in TI],len(V));w_=(sm(2.0,2.5,V0[:,1])*sm(4.6,4.0,V0[:,1])*sm(1.95,1.55,np.abs(V0[:,0]))*sm(.1,.5,V0[:,2]))[:,None];V=V*(1-w_)+smooth(V,E,40)*w_;J={b:V[VG[rig[b]['head']['cube_name']]].mean(0) if False else None for b in []}
    def jp(b):
        q=rig[b]['head'];lo=VG[q['cube_name']];ix=[v for r in lo for v in range(r[0],r[1]+1)] if isinstance(lo[0],list) else lo;return V[ix].mean(0)
    JP=np.array([jp(b) if b!='Root' else [0,0,0] for b in ORDER]);g=GLB();s=.1
    kid=h['age']<13;feet=smooth(V,E,3)
    from scipy.spatial import cKDTree
    bv=np.array(sorted({v for i in bodyF for v in F[i] if -5.6<V0[v,1]<6}));bn=normals(V,tri([F[i] for i in bodyF]));tree=(cKDTree(V[bv]),V[bv],bn[bv]);X_=abs;mn=min
    band=lambda v,a,b:mn(v-a,b-v)
    Sh=[shell(V,'boot',lambda c:-4.55-.35*c[2]*(c[1]>-6)-c[1],.075,E,5,tree),shell(V,'belt',lambda c:band(c[1]+.12*X_(c[0]),.62,1.02),.06,E,8,tree),
        shell(V,'chest',lambda c:mn(1.32-X_(c[0])-.10*(4.2-c[1])**2*(c[1]<4.2),c[1]-2.35-.55*X_(c[0]),5.15-c[1]-.55*(1-mn(1,X_(c[0])))*(c[2]>0)),.075,E,22 if h['sex']=='female' and not kid else 7,tree),
        shell(V,'brace',lambda c:band(X_(c[0])+.30*(c[2]-.2),2.80,3.55),.05,E,4,tree),shell(V,'pad',lambda c:mn(2.12-X_(c[0]),X_(c[0])-1.34,c[1]-4.02+.9*(X_(c[0])-1.7)**2*0),.11,E,9,tree),shell(V,'knee',lambda c:mn(.52-((c[1]+3.2)/1.0)**2*.52-.0,c[2]-.02),.055,E,5,tree)]
    gy=min(x['P'][:,1].min() for x in Sh);off=np.array([0,-gy,0]);JP[1:]+=off;JP[0]=0
    X=lambda P:((P+off)*s).astype('f4')
    prims=[]
    def prim(P,I,n,uv,w,mat,morph=None,col=None):
        N=len(P);j,ww=top(w);at=dict(POSITION=g.acc(X(P),'VEC3',34962),NORMAL=g.acc(n.astype('f4'),'VEC3',34962),TEXCOORD_0=g.acc(uv.astype('f4'),'VEC2',34962),JOINTS_0=g.acc(j,'VEC4',34962),WEIGHTS_0=g.acc(ww,'VEC4',34962,True))
        if col is not None: at['COLOR_0']=g.acc(np.uint8(np.clip(np.c_[col,np.ones(len(col))],0,1)*255),'VEC4',34962,True)
        p=dict(attributes=at,indices=g.acc(I.astype('u2' if N<65535 else 'u4').ravel(),'SCALAR',34963),material=mat);d=dict(primitives=[p])
        if morph is not None: p['targets']=[dict(POSITION=g.sparse((m*s).astype('f4'))) for m in morph];d['weights']=[0]*len(morph);d['extras']=dict(targetNames=MN)
        g.j['meshes'].append(d);prims.append(len(g.j['meshes'])-1)
    MN=['open','blink','smile','brow','round','frown'];U='expression/units/caucasian/';MT=[{U+'mouth-open':.75},{U+'eye-left-closure':1,U+'eye-right-closure':1},{U+'mouth-corner-puller':.8,U+'eye-left-slit':.25,U+'eye-right-slit':.25},{U+'eyebrows-left-inner-up':.7,U+'eyebrows-right-inner-up':.7,U+'eyebrows-left-up':.6,U+'eyebrows-right-up':.6},{U+'mouth-protusion':.7,U+'mouth-pursing':.5},{U+'eyebrows-left-down':1,U+'eyebrows-right-down':1,U+'nose-compression':.4}]
    def mv(d):
        Q=np.zeros_like(V)
        for t,w in d.items(): apply(Q,t,w)
        return Q
    MO=[mv(d) for d in MT]
    alb,nm,orm,em=paint(h,h.get('tex',2048));ac=[float(v) for v in srgb(h['accent'])**2.2]
    g.j['materials']+= [dict(name='skin',pbrMetallicRoughness=dict(baseColorTexture=g.tex(jpg(alb,84)),metallicRoughnessTexture=g.tex(jpg(orm,85)),metallicFactor=1,roughnessFactor=1),normalTexture=g.tex(jpg(cv2.resize(nm,(1024,1024),interpolation=cv2.INTER_AREA) if 0 else nm,72)),emissiveTexture=g.tex(jpg(em,80)),emissiveFactor=ac),
      dict(name='gear',pbrMetallicRoughness=dict(metallicFactor=.9,roughnessFactor=.34)),dict(name='eye',pbrMetallicRoughness=dict(baseColorTexture=g.tex(eye(h)),metallicFactor=0,roughnessFactor=.06)),dict(name='mouth',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.3)),
      dict(name='hair',doubleSided=True,alphaMode='MASK',alphaCutoff=.35,pbrMetallicRoughness=dict(baseColorTexture=g.tex(strandtex(),'image/png'),metallicFactor=0,roughnessFactor=.62)),dict(name='lash',doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[.012,.009,.008,1],metallicFactor=0,roughnessFactor=.8)),dict(name='cape',doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[1,1,1,1],metallicFactor=0,roughnessFactor=.75))]
    src,uv,I=body(V);nv=normals(V,tri([F[i] for i in bodyF]));prim(V[src],I,nv[src],uv,WT[src],0,[m[src] for m in MO])
    base,trim=srgb(h['gear'])**2.2,srgb(h['trim'])**2.2;P=[];II=[];n=[];w=[];C=[];uvg=[];k=0
    for q in Sh:
        e=.10 if q['name']!='belt' else .07;t=sm(e+.03,e,q['d'])[:,None];dirt=(.75+.5*fbm(np.float32(q['ref']),5,3))[:,None];c=(base*(1-t)+trim*t)*dirt
        if q['name']=='boot': c=np.where((q['ref'][:,1]<-7.95)[:,None],base*.25,c)
        P.append(q['P']);II.append(q['I']+k);k+=len(q['P']);n.append(normals(q['P'],q['I']));w.append(q['w']);C.append(c);uvg.append(q['ref'][:,[0,1]]*.35)
    prim(np.concatenate(P),np.concatenate(II),np.concatenate(n),np.concatenate(uvg),np.concatenate(w),1,None,np.concatenate(C))
    ep,eu,ei=eyes(V,h);hw=np.zeros((len(ep),len(ORDER)),np.float32);hw[:,BI['head']]=1;prim(ep,ei,normals(ep,ei),eu,hw,2)
    ids,mi=helper(V,['helper-upper-teeth','helper-lower-teeth','helper-tongue']);mc=np.where(np.isin(ids,helper(V,['helper-tongue'])[0])[:,None],[.35,.09,.08],[.50,.46,.39]).astype('f4');z=np.zeros((len(ids),len(ORDER)),np.float32);z[:,BI['head']]=1;prim(V[ids],mi,normals(V[ids],mi),np.zeros((len(ids),2)),z,3,[m[ids] for m in MO],mc)
    ids,mi=helper(V,['helper-l-eyelashes-1','helper-l-eyelashes-2','helper-r-eyelashes-1','helper-r-eyelashes-2']);z=np.zeros((len(ids),len(ORDER)),np.float32);z[:,BI['head']]=1;prim(V[ids],mi,normals(V[ids],mi),np.zeros((len(ids),2)),z,5,[m[ids] for m in MO])
    hp,hu,hi,hc,til,hs=hair(V,h,rng);z=np.zeros((len(hp),len(ORDER)),np.float32);z[:,BI['head']]=1
    if h['hair'] in('long',): t=np.clip((JP[BI['neck_01']][1]-off[1]-hp[:,1])/1.5,0,1);z[:,BI['head']]=1-t*.75;z[:,BI['spine_03']]=t*.75
    hn=normals(hp,hi);ctr=V[[v for v in range(13380) if V0[v,1]>7]].mean(0);rad=hp-ctr;rad/=np.linalg.norm(rad,axis=1,keepdims=True)+1e-9;hn=rad+til;hn/=np.linalg.norm(hn,axis=1,keepdims=True)
    root,tip=srgb(h['hairc'])**2.2,srgb(h.get('tip',h['hairc']))**2.2;hcol=(root*(1-hu[:,1:2])+tip*hu[:,1:2])*hc[:,None];prim(hp,hi,hn,hu,z,4,None,hcol)
    names=list(ORDER);par=[rig[b]['parent'] for b in ORDER];JW=list(JP)
    if h.get('cape'):
        sh=(JP[BI['upperarm_l']]-off);ny,nx=16,15;top_y=sh[1]+.10;bk=[];L_=(top_y-(gy+2.4));
        tsm=smooth(V,E,10);TV=sorted({v for i in TI for v in F[i]});bk_v=np.array([v for i in bodyF for v in F[i] if V0[v,2]<.2 and abs(V0[v,0])<1.7 and -3<V0[v,1]<5.6]);bk_v=np.unique(bk_v);
        for r in range(ny):
            for c_ in range(nx):
                u=c_/(nx-1)*2-1;v=r/(ny-1);hw_=sh[0]*(.92+.55*v);x=u*hw_;y=top_y-v*L_-.18*(abs(u)**2)*(1-v);zb=np.min(V[bk_v,2]-1.4*np.maximum(0,np.hypot(V[bk_v,0]-np.clip(x,-1.2,1.2),V[bk_v,1]-y)-.45)*-1) if v<.62 else bk[(ny*62//100-0)*0+len(bk)-nx][2]-.03;bk.append(np.array([x,y,zb-.20-.10*v+.05*np.cos(u*10)*v]))
        cp=np.array(bk);ci=np.array([t for r in range(ny-1) for c_ in range(nx-1) for t in ((r*nx+c_,r*nx+c_+1,(r+1)*nx+c_),(r*nx+c_+1,(r+1)*nx+c_+1,(r+1)*nx+c_))]);nb=4;par_='spine_03';W2=np.zeros((len(cp),len(ORDER)+nb),np.float32);vv=np.repeat(np.arange(ny)/(ny-1),nx)
        for b in range(nb):
            names.append(f'cape{b}');par.append(par_);par_=f'cape{b}';JW.append(np.array([0,top_y-b/nb*L_,cp[int(b/nb*(ny-1))*nx+nx//2][2]])+off)
        x=vv*nb-.35
        for b in range(-1,nb): t=np.clip(1-np.abs(x-b),0,1);W2[:,BI['spine_03'] if b<0 else len(ORDER)+b]+=t
        W2[:,-1]+=np.clip(x-(nb-1),0,1);W2[vv<.05]=0;W2[vv<.05,BI['spine_03']]=1
        cc=srgb(h['cape'])**2.2;ecol=np.where((np.abs(np.tile(np.linspace(-1,1,nx),ny))>.93)[:,None]|(vv>.95)[:,None],trim,cc*(.8+.4*(1-vv[:,None])));prim(cp,ci,normals(cp,ci),np.c_[np.tile(np.linspace(0,1,nx),ny),vv]*[3,5],W2,6,None,ecol)
    base_=len(g.j['nodes'])
    for b,p,j in zip(names,par,JW): q=JW[names.index(p)] if p else np.zeros(3);g.j['nodes'].append(dict(name=b,translation=((j-q)*s).tolist(),children=[base_+k for k in range(len(names)) if par[k]==b]))
    for q in g.j['nodes']:
        if not q['children']: del q['children']
    ib=np.tile(np.eye(4,dtype='f4'),(len(names),1,1));ib[:,3,:3]=-np.array(JW)*s;g.j['skins']=[dict(joints=[base_+k for k in range(len(names))],inverseBindMatrices=g.acc(ib.reshape(-1,16),'MAT4'),skeleton=base_)]
    rt=[base_]
    for m in prims: g.j['nodes'].append(dict(mesh=m,skin=0,name=g.j['materials'][g.j['meshes'][m]['primitives'][0]['material']]['name']));rt.append(len(g.j['nodes'])-1)
    g.j['scenes'][0]['nodes']=rt;g.save(A+f'out/{name}.glb');print(name,os.path.getsize(A+f'out/{name}.glb')//1024,'KB','height',round((V[bodyFv()][:,1].max()-gy)*.1,2),'hair tris',len(hi))
def bodyFv(): return np.unique([v for i in bodyF for v in F[i]])
def eye(h):
    im=cv2.imread(D+'eyes/materials/brown_eye.png',cv2.IMREAD_UNCHANGED)[...,:3];im=cv2.resize(im,(512,512),interpolation=cv2.INTER_AREA).astype(np.float32)
    if h.get('iris'):
        t=np.array(h['iris'][::-1],np.float32);hsv=cv2.cvtColor(np.uint8(im),cv2.COLOR_BGR2HSV);m=((hsv[...,1]>95)*1.).astype(np.float32);m=cv2.GaussianBlur(m,(0,0),2)[...,None];l=im.mean(2,keepdims=True)/90;im=im*(1-m)+np.clip(l*t,0,255)*m
    return jpg(np.uint8(im),90)
HEROES=dict(
 storm=dict(seed=1,age=24,sex='female',mus=.62,wei=.42,hgt=.62,skin=(182,128,95),lips=(158,78,72),roots=(.16,.12,.11),browc=(30,20,18),kajal=1,suit=(18,70,92),suit2=(16,22,30),accent=(110,226,255),gear=(120,140,150),trim=(190,235,245),hair='pony',hairc=(34,24,22),tip=(58,36,30),cape=(14,60,84),shape={'nose/nose-scale-horiz-decr':.3} ),
 flame=dict(seed=2,age=28,sex='male',mus=.78,wei=.5,hgt=.56,skin=(168,114,82),lips=(140,84,74),roots=(.15,.12,.11),browc=(24,17,15),brow=1.35,beard=(.42,.38,.38),suit=(112,24,20),suit2=(26,18,18),accent=(255,150,60),gear=(168,120,60),trim=(255,214,140),hair='short',len=.40,hairc=(26,20,19),cape=(92,14,12)),
 time=dict(seed=3,age=72,sex='male',mus=.5,wei=.55,hgt=.6,old=1,skin=(164,114,86),lips=(140,92,82),roots=(.75,.74,.74),browc=(150,146,142),beard=(1.2,1.22,1.26),beardcards=1100,suit=(58,52,86),suit2=(24,22,34),accent=(240,205,130),gear=(150,128,84),trim=(244,222,160),hair='grey',len=.42,hairc=(188,186,184),tip=(226,226,226),hairline=8.14,cape=(40,36,66)),
 voice=dict(seed=4,age=64,sex='female',mus=.45,wei=.58,hgt=.45,old=.75,skin=(176,126,95),lips=(150,78,74),roots=(.6,.58,.58),browc=(84,74,70),kajal=1,suit=(96,28,78),suit2=(30,16,30),accent=(255,150,215),gear=(150,130,140),trim=(250,214,232),hair='bun',hairc=(150,146,146),tip=(196,192,190),cape=(74,18,60)),
 star=dict(seed=5,age=9,sex='female',mus=.5,wei=.45,hgt=.5,skin=(190,138,104),lips=(176,98,90),roots=(.16,.12,.11),browc=(38,26,22),brow=.8,cape=(24,92,96),suit=(36,58,88),suit2=(26,42,66),accent=(120,245,205),gear=(70,150,150),trim=(196,255,236),hair='long',len=2.0,hairc=(36,25,22),tip=(66,42,34)),
 leaf=dict(seed=6,age=11,sex='male',mus=.5,wei=.45,hgt=.5,skin=(172,120,88),lips=(156,92,82),roots=(.15,.12,.11),browc=(28,20,18),cape=(40,96,50),suit=(34,84,54),suit2=(24,30,26),accent=(190,255,120),gear=(120,110,80),trim=(230,236,170),hair='messy',len=.46,hairc=(28,21,19)))
if __name__=='__main__':
    os.makedirs(A+'out',exist_ok=True)
    for n in (sys.argv[1:] or HEROES): build(n,HEROES[n])
