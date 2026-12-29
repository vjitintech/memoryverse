# Sculpts animals as smooth unions of tapered limbs, colours them, rigs them and gives them a gait.
import numpy as np, sys, math, bpy, mathutils
from skimage.measure import marching_cubes
from mathutils import noise as mn
V3=lambda *a:np.array(a,float)
def sides(parts):
    mid={p['bone'] for p in parts if not p.get('mir')}
    o=[]
    for p in parts:
        if p.get('mir'):
            for s,t in((1,'L'),(-1,'R')):
                q=dict(p);f=np.array([1,s,1.]);q['a']=np.array(p['a'],float)*f
                if 'b' in p:q['b']=np.array(p['b'],float)*f
                if 'yaw' in p:q['yaw']=p['yaw']*s
                if 'roll' in p:q['roll']=p['roll']*s
                q['bone']=p['bone']+(t if p['bone'] not in mid else '');q['side']=s;o.append(q)
        else: o.append(dict(p,a=np.array(p['a'],float),**({'b':np.array(p['b'],float)} if 'b' in p else {})))
    return o
def cone(P,a,ra,b,rb):
    d=b-a;L=d@d;t=np.clip(((P-a)@d)/L,0,1);return np.linalg.norm(P-a-t[:,None]*d,axis=1)-(ra+(rb-ra)*t)
def ell(P,c,r,yaw=0,roll=0,pit=0):
    q=P-c;cy,sy=math.cos(yaw),math.sin(yaw);q=np.stack([q[:,0]*cy+q[:,1]*sy,-q[:,0]*sy+q[:,1]*cy,q[:,2]],1);cr,sr=math.cos(roll),math.sin(roll);q=np.stack([q[:,0],q[:,1]*cr+q[:,2]*sr,-q[:,1]*sr+q[:,2]*cr],1);cp,sp=math.cos(pit),math.sin(pit);q=np.stack([q[:,0]*cp+q[:,2]*sp,q[:,1],-q[:,0]*sp+q[:,2]*cp],1)
    r=np.array(r);k0=np.linalg.norm(q/r,axis=1);k1=np.linalg.norm(q/(r*r),axis=1)+1e-9;return k0*(k0-1)/k1
def sdf(P,parts,k):
    # limbs that share a joint form one smooth tube; tubes then melt into each other
    ch=[]
    for p in parts:
        t=next((c for c in ch if 'b' in p and 'b' in c[-1] and np.allclose(c[-1]['b'],p['a']) and 'k' not in p),None)
        (t.append(p) if t else ch.append([p]))
    D=None
    for C_ in ch:
        d=None
        for p in C_:
            q=ell(P,p['a'],p['r'],p.get('yaw',0),p.get('roll',0),p.get('pit',0)) if 'r' in p else cone(P,p['a'],p['ra'],p['b'],p['rb'])
            if d is None:d=q
            else:
                kk=.05*p['ra']*4;h=np.clip(.5+.5*(d-q)/kk,0,1);d=d*(1-h)+q*h-kk*h*(1-h)*.55
        kk=C_[0].get('k',k)
        if D is None:D=d
        else:
            h=np.clip(.5+.5*(D-d)/kk,0,1);D=D*(1-h)+d*h-kk*h*(1-h)
    return D
def _old(P,parts,k):
    D=None
    for p in parts:
        d=ell(P,p['a'],p['r'],p.get('yaw',0),p.get('roll',0),p.get('pit',0)) if 'r' in p else cone(P,p['a'],p['ra'],p['b'],p['rb'])
        kk=p.get('k',k)
        if D is None:D=d
        else:
            h=np.clip(.5+.5*(D-d)/kk,0,1);D=D*(1-h)+d*h-kk*h*(1-h)
    return D
c=lambda bone,a,ra,b,rb,mir=0,**k:dict(bone=bone,a=a,ra=ra,b=b,rb=rb,mir=mir,**k)
e=lambda bone,a,r,mir=0,**k:dict(bone=bone,a=a,r=r,mir=mir,**k)
B={}
B['brachio']=dict(k=.22,tris=9000,col=((.30,.29,.24),(.52,.48,.39)),spot=.35,parts=[c('body',(-.95,0,1.8),.52,(0,0,2.0),.74),c('body',(0,0,2.0),.74,(.95,0,2.3),.55),
 c('neck1',(1.1,0,2.5),.42,(1.75,0,3.5),.24),c('neck2',(1.75,0,3.5),.24,(2.2,0,4.6),.165),c('neck3',(2.2,0,4.6),.165,(2.5,0,5.45),.125),e('head',(2.62,0,5.52),(.24,.15,.17),k=.10),c('head',(2.66,0,5.46),.13,(3.02,0,5.36),.105,k=.10),e('head',(2.62,0,5.68),(.10,.06,.07),k=.07),
 c('tail1',(-1.2,0,1.85),.44,(-2.3,0,1.62),.25),c('tail2',(-2.3,0,1.62),.25,(-3.5,0,1.35),.11),c('tail3',(-3.5,0,1.35),.11,(-4.8,0,1.25),.03),
 c('fu',(.85,.42,2.15),.32,(.80,.46,1.15),.18,1),c('fl',(.80,.46,1.15),.18,(.84,.46,.12),.16,1,k=.1),c('hu',(-.8,.42,1.7),.40,(-.66,.46,.95),.22,1),c('hl',(-.66,.46,.95),.22,(-.82,.46,.12),.18,1,k=.1)],
 bones=dict(body=(None,(0,0,2)),neck1=('body',(1,0,2.4)),neck2=('neck1',(1.75,0,3.5)),neck3=('neck2',(2.2,0,4.6)),head=('neck3',(2.5,0,5.45)),tail1=('body',(-1.1,0,1.85)),tail2=('tail1',(-2.3,0,1.62)),tail3=('tail2',(-3.5,0,1.35)),fu=('body',(.85,.42,2.1)),fl=('fu',(.8,.46,1.15)),hu=('body',(-.8,.42,1.75)),hl=('hu',(-.66,.46,.95))),gait='walk4',amp=.30,secs=3.2)
B['trex']=dict(k=.17,tris=9000,col=((.20,.17,.12),(.46,.40,.30)),spot=.55,parts=[c('body',(-.1,0,2.0),.50,(.75,0,2.12),.47),c('neck',(.85,0,2.3),.38,(1.30,0,2.72),.27),e('head',(1.62,0,2.98),(.36,.20,.24),k=.10),c('head',(1.6,0,2.98),.20,(2.22,0,2.88),.125,k=.12),c('jaw',(1.50,0,2.74),.13,(2.12,0,2.66),.075,k=.045),e('head',(1.78,.13,3.14),(.10,.04,.05),1,k=.05),
 c('tail1',(-.4,0,2.0),.44,(-1.4,0,2.0),.24),c('tail2',(-1.4,0,2.0),.24,(-2.4,0,2.0),.12),c('tail3',(-2.4,0,2.0),.12,(-3.4,0,2.05),.03),
 c('hu',(-.02,.32,1.9),.40,(.30,.38,1.18),.20,1),c('hl',(.30,.38,1.18),.20,(-.16,.38,.52),.095,1,k=.08),c('hf',(-.16,.38,.52),.095,(.06,.38,.09),.10,1,k=.06),c('hf',(.06,.38,.08),.10,(.42,.38,.05),.05,1,k=.05),c('hf',(.04,.38,.08),.09,(.32,.52,.05),.045,1,k=.05),c('hf',(.04,.38,.08),.09,(.34,.25,.05),.045,1,k=.05),
 c('arm',(.92,.26,1.92),.10,(1.02,.32,1.68),.055,1,k=.06),c('arm',(1.02,.32,1.68),.055,(1.20,.30,1.66),.035,1,k=.03)],
 bones=dict(body=(None,(0,0,2)),neck=('body',(.85,0,2.3)),head=('neck',(1.35,0,2.8)),jaw=('head',(1.45,0,2.8)),tail1=('body',(-.4,0,2)),tail2=('tail1',(-1.4,0,2)),tail3=('tail2',(-2.4,0,2)),hu=('body',(0,.32,1.95)),hl=('hu',(.3,.38,1.18)),hf=('hl',(-.16,.38,.52)),arm=('body',(.92,.26,1.95))),gait='walk2',amp=.42,secs=1.7)
B['elephant']=dict(k=.17,tris=9000,col=((.24,.225,.21),(.40,.37,.34)),spot=.15,parts=[c('body',(-.72,0,1.78),.60,(.35,0,1.82),.68),c('body',(.35,0,1.82),.66,(.85,0,1.95),.48),e('head',(1.22,0,2.22),(.38,.34,.46)),e('head',(1.18,0,2.52),(.26,.26,.20)),c('head',(1.42,0,2.1),.24,(1.62,0,1.75),.17),
 c('trunk1',(1.62,0,1.75),.17,(1.74,0,1.12),.115,k=.08),c('trunk2',(1.74,0,1.12),.115,(1.70,0,.55),.08,k=.05),c('trunk2',(1.70,0,.55),.08,(1.86,0,.34),.06,k=.04),e('ear',(.98,.50,2.12),(.36,.055,.48),1,yaw=.45,k=.05),
 c('fu',(.62,.34,1.6),.27,(.62,.36,.85),.20,1),c('fl',(.62,.36,.85),.19,(.62,.36,.12),.19,1,k=.08),c('hu',(-.75,.34,1.6),.33,(-.68,.36,.85),.21,1),c('hl',(-.68,.36,.85),.20,(-.78,.36,.12),.18,1,k=.08),c('tail1',(-1.28,0,1.95),.06,(-1.42,0,1.05),.025,k=.05)],
 tubes=[('head',[(1.46,.17,1.86),(1.78,.23,1.55),(2.12,.21,1.52),(2.32,.17,1.66)],[.062,.052,.036,.012],(.80,.74,.62))],
 bones=dict(body=(None,(0,0,1.8)),head=('body',(1.0,0,2.1)),trunk1=('head',(1.62,0,1.78)),trunk2=('trunk1',(1.74,0,1.12)),ear=('head',(1.12,.36,2.2)),fu=('body',(.62,.34,1.6)),fl=('fu',(.62,.36,.85)),hu=('body',(-.75,.34,1.6)),hl=('hu',(-.68,.36,.85)),tail1=('body',(-1.28,0,1.95))),gait='walk4',amp=.34,secs=2.4)
B['deer']=dict(k=.075,tris=6500,col=((.30,.17,.085),(.62,.50,.36)),spot=.1,parts=[c('body',(-.42,0,.98),.205,(.05,0,.97),.20),c('body',(.05,0,.97),.20,(.40,0,1.02),.215),c('neck',(.46,0,1.10),.16,(.68,0,1.48),.095),c('head',(.72,0,1.56),.092,(.98,0,1.47),.045,k=.05),e('ear',(.67,.125,1.66),(.035,.085,.045),1,roll=.4,k=.02),c('tail1',(-.60,0,1.05),.05,(-.68,0,.92),.03,k=.04),
 c('fu',(.36,.10,.92),.10,(.35,.11,.52),.046,1,k=.05),c('fl',(.35,.11,.52),.043,(.36,.11,.05),.030,1,k=.02),c('hu',(-.44,.10,.95),.145,(-.38,.12,.60),.062,1,k=.05),c('hl',(-.38,.12,.60),.055,(-.52,.12,.38),.040,1,k=.02),c('hl',(-.52,.12,.38),.038,(-.47,.12,.05),.030,1,k=.02)],
 tubes=[('head',[(.68,.05,1.63),(.58,.16,1.80),(.56,.29,1.98),(.68,.34,2.16)],[.020,.017,.013,.005],(.42,.33,.22)),('head',[(.60,.13,1.76),(.74,.17,1.90)],[.014,.004],(.42,.33,.22)),('head',[(.565,.25,1.93),(.71,.24,2.06)],[.013,.004],(.42,.33,.22)),('head',[(.57,.29,1.98),(.44,.36,2.14)],[.012,.004],(.42,.33,.22))],
 bones=dict(body=(None,(0,0,1)),neck=('body',(.44,0,1.08)),head=('neck',(.7,0,1.52)),ear=('head',(.68,.07,1.63)),tail1=('body',(-.6,0,1.05)),fu=('body',(.36,.1,.95)),fl=('fu',(.35,.11,.52)),hu=('body',(-.44,.1,.98)),hl=('hu',(-.38,.12,.6))),gait='walk4',amp=.42,secs=1.25)
B['bear']=dict(k=.13,tris=7500,col=((.74,.70,.60),(.88,.86,.79)),spot=.05,parts=[c('body',(-.62,0,.92),.40,(.0,0,.92),.42),c('body',(.0,0,.92),.42,(.52,0,.96),.36),c('neck',(.62,0,1.02),.29,(1.02,0,1.12),.20),e('head',(1.18,0,1.16),(.20,.155,.16),k=.08),c('head',(1.28,0,1.13),.10,(1.48,0,1.08),.062,k=.06),e('head',(1.08,.12,1.31),(.045,.05,.055),1,k=.03),
 c('fu',(.50,.22,.82),.20,(.52,.25,.44),.135,1,k=.09),c('fl',(.52,.25,.44),.13,(.52,.25,.10),.11,1,k=.05),c('fl',(.52,.25,.08),.10,(.68,.25,.06),.075,1,k=.05),c('hu',(-.62,.22,.82),.25,(-.55,.25,.44),.15,1,k=.09),c('hl',(-.55,.25,.44),.14,(-.66,.25,.10),.11,1,k=.05),c('hl',(-.66,.25,.08),.10,(-.46,.25,.06),.075,1,k=.05)],
 bones=dict(body=(None,(0,0,.92)),neck=('body',(.6,0,1.0)),head=('neck',(1.05,0,1.12)),fu=('body',(.5,.22,.85)),fl=('fu',(.52,.25,.44)),hu=('body',(-.62,.22,.85)),hl=('hu',(-.55,.25,.44))),gait='walk4',amp=.36,secs=1.7)
B['whale']=dict(k=.30,tris=8000,col=((.045,.06,.075),(.52,.56,.58)),spot=.25,belly=1,parts=[c('body',(2.6,0,.02),.42,(1.4,0,.0),.78),c('body',(1.4,0,.0),.78,(-.2,0,.0),.80),c('tail1',(-.2,0,.0),.78,(-2.0,0,.06),.42),c('tail2',(-2.0,0,.06),.42,(-3.5,0,.12),.15),e('body',(3.0,0,.06),(.75,.40,.26)),e('tail1',(-1.7,0,.52),(.34,.05,.16),k=.12),e('fin',(1.0,1.45,-.38),(.30,1.05,.055),1,yaw=.45,k=.16),e('fluke',(-3.92,.62,.13),(.30,.72,.045),1,yaw=.52,k=.12)],
 bones=dict(body=(None,(1,0,0)),tail1=('body',(-.2,0,0)),tail2=('tail1',(-2.0,0,.06)),fluke=('tail2',(-3.5,.05,.12)),fin=('body',(1.3,.6,-.3))),gait='swim',amp=.16,secs=4.5)
B['gull']=dict(k=.05,tris=3600,col=((.42,.45,.49),(.92,.92,.90)),spot=0,belly=1,parts=[c('body',(.18,0,0),.075,(-.20,0,0),.05),e('body',(.02,0,-.01),(.24,.085,.085)),e('body',(.27,0,.045),(.072,.052,.052)),c('body',(.33,0,.04),.020,(.40,0,.025),.008,k=.02),e('body',(-.34,0,.0),(.15,.085,.012),k=.05),e('w1',(.03,.30,.03),(.115,.27,.018),1,yaw=-.12,k=.04),e('w2',(-.03,.73,.03),(.085,.31,.013),1,yaw=.30,k=.04)],
 bones=dict(body=(None,(0,0,0)),w1=('body',(.04,.07,.03)),w2=('w1',(.05,.50,.03))),gait='fly',amp=.55,secs=1.1)
B['ptero']=dict(k=.06,tris=5000,col=((.26,.19,.13),(.55,.44,.32)),spot=.3,belly=1,parts=[c('body',(.22,0,0),.11,(-.28,0,0),.055),c('body',(.28,0,.05),.065,(.52,0,.16),.05),c('body',(.52,0,.17),.062,(.66,0,.15),.05,k=.03),c('body',(.64,0,.145),.040,(1.12,0,.06),.010,k=.02),c('body',(.50,0,.20),.036,(.12,0,.36),.010,k=.03),c('body',(-.26,.05,0),.035,(-.58,.09,-.02),.014,1,k=.03),e('w1',(.03,.46,.03),(.24,.44,.018),1,yaw=-.10,k=.05),e('w2',(-.05,1.35,.03),(.165,.66,.012),1,yaw=.24,k=.05),c('w1',(.16,.10,.04),.040,(.24,.85,.04),.028,1,k=.02),c('w2',(.24,.85,.04),.028,(-.10,2.0,.03),.009,1,k=.02)],
 bones=dict(body=(None,(0,0,0)),w1=('body',(.10,.09,.03)),w2=('w1',(.18,.86,.03))),gait='fly',amp=.34,secs=2.0)
def tube(path,rad,col,seg=8):
    P=[mathutils.Vector(p) for p in path]
    # smooth the path
    Q=[];R=[]
    for i in range(len(P)-1):
        for s in range(4):
            t=s/4;p0=P[max(i-1,0)];p1=P[i];p2=P[i+1];p3=P[min(i+2,len(P)-1)];Q.append(.5*((2*p1)+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3));R.append(rad[i]+(rad[i+1]-rad[i])*t)
    Q.append(P[-1]);R.append(rad[-1]);v=[];f=[]
    for i,q in enumerate(Q):
        d=(Q[min(i+1,len(Q)-1)]-Q[max(i-1,0)]).normalized();u=d.orthogonal().normalized();w=d.cross(u)
        for s in range(seg):a=s/seg*math.tau;v.append(tuple(q+(u*math.cos(a)+w*math.sin(a))*R[i]))
        if i:
            for s in range(seg):n=(s+1)%seg;f.append(((i-1)*seg+s,(i-1)*seg+n,i*seg+n,i*seg+s))
    return v,f
def build(n):
    b=B[n];parts=sides(b['parts']);bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
    ends=[];[ends.extend([p['a']-(max(p['r']) if 'r' in p else p['ra']),p['a']+(max(p['r']) if 'r' in p else p['ra'])]+([p['b']-p['rb'],p['b']+p['rb']] if 'b' in p else [])) for p in parts]
    lo=np.min(ends,0)-.08;hi=np.max(ends,0)+.08;M=7.5e6;h=(np.prod(hi-lo)/M)**(1/3);N=np.ceil((hi-lo)/h).astype(int);ax=[lo[i]+np.arange(N[i])*h for i in range(3)]
    D=np.empty(N,np.float32)
    for i in range(N[0]):
        Y,Z=np.meshgrid(ax[1],ax[2],indexing='ij');P=np.stack([np.full(Y.size,ax[0][i]),Y.ravel(),Z.ravel()],1);D[i]=sdf(P,parts,b['k']).reshape(Y.shape)
    v,f,_,_=marching_cubes(D,0);v=v*h+lo;print(n,'grid',N,'verts',len(v),flush=True)
    me=bpy.data.meshes.new(n);me.from_pydata(v.tolist(),[],f[:,::-1].tolist());o=bpy.data.objects.new(n,me);S.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True)
    size=hi-lo;L=float(np.max(size))
    # skin folds and muscle
    me.update();nor=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('normal',nor);nor=nor.reshape(-1,3)
    fr=26/L;d=np.array([mn.fractal(mathutils.Vector(p*fr),.9,2.1,4)*.55+(1-abs(mn.noise(mathutils.Vector((p[0]*fr*2.2,p[1]*fr*2.2,p[2]*fr*5)))))*.35 for p in v]);amp=.0022*L*(0 if n in('gull',) else 1)*(.5 if n in('deer','ptero','whale') else 1);v2=v+nor*(d*amp)[:,None];me.vertices.foreach_set('co',v2.astype(np.float32).ravel())
    m=o.modifiers.new('d','DECIMATE');m.ratio=min(1,b['tris']/len(f));bpy.ops.object.modifier_apply(modifier='d');bpy.ops.object.shade_smooth()
    me=o.data;co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3).astype(float);me.vertices.foreach_get('normal',nor:=np.empty(len(me.vertices)*3,np.float32));nor=nor.reshape(-1,3)
    ao=np.ones(len(co))
    for s in(.02,.05,.10):ao-=np.clip(s*L-sdf(co+nor*s*L,parts,b['k']),0,None)/(s*L)*.42
    ao=np.clip(ao/np.percentile(ao,88),.22,1)**.9
    top=np.array(b['col'][0]);bot=np.array(b['col'][1]);up=nor[:,2]*.5+.5;zz=(co[:,2]-lo[2])/size[2];w=np.clip(.55-up*1.0+.25,0,1) if not b.get('belly') else np.clip((.42-up)*6,0,1)
    nz=np.array([mn.fractal(mathutils.Vector(p*(9/L)),.8,2,5) for p in co]);nf=np.array([mn.noise(mathutils.Vector(p*(60/L))) for p in co]);ww=np.clip(w+nz*.35,0,1)[:,None];C=top*(1-ww)+bot*ww;C*=(1+nf[:,None]*.16);C*=1-b['spot']*np.clip(nz*2.2,0,1)[:,None]*np.clip(up*1.4-.2,0,1)[:,None]
    if n=='deer':C[(co[:,2]<.34)]*=.55;C[(co[:,0]>.95)]*=.25
    if n=='bear':C[co[:,0]>1.47]=(.03,.03,.03)
    if n=='gull':tip=np.abs(co[:,1])>.86;C[tip]=(.05,.05,.06);C[co[:,0]>.335]=(.85,.50,.08)
    # eyes: a dark dot either side of the head
    eye=dict(brachio=(2.68,.125,5.56,.045),trex=(1.80,.165,3.06,.05),elephant=(1.44,.27,2.27,.05),deer=(.785,.075,1.585,.024),bear=(1.30,.10,1.20,.028),whale=(2.55,.40,-.12,.05),gull=(.295,.045,.06,.014),ptero=(.60,.052,.185,.02))[n]
    for s in(1,-1):C[np.linalg.norm(co-np.array([eye[0],eye[1]*s,eye[2]]),axis=1)<eye[3]*1.25]=(.012,.01,.008)
    C=C*ao[:,None]
    # bones and weights
    bn={}
    for k,(pa,pv) in b['bones'].items():
        mir=all(p.get('mir') for p in b['parts'] if p['bone']==k)
        if mir:
            for s,t in((1,'L'),(-1,'R')):bn[k+t]=(pa+t if pa and all(p.get('mir') for p in b['parts'] if p['bone']==pa) else pa,(pv[0],pv[1]*s,pv[2]))
        else:bn[k]=(pa,pv)
    names=list(bn);W=np.full((len(co),len(names)),1e9)
    for p in parts:
        d=ell(co,p['a'],p['r'],p.get('yaw',0),p.get('roll',0)) if 'r' in p else cone(co,p['a'],p['ra'],p['b'],p['rb']);i=names.index(p['bone']);W[:,i]=np.minimum(W[:,i],d)
    W=np.exp(-(W-W.min(1,keepdims=True))/(b['k']*.30));W[W<.04]=0
    k=np.argsort(-W,1)[:,4:];np.put_along_axis(W,k,0,1);W/=W.sum(1,keepdims=True)
    tb=[]
    for bone,path,rad,colr in b.get('tubes',[]):
        for s in(1,-1):tb.append((bone,*tube([(x,y*s,z) for x,y,z in path],rad,colr),colr))
    for bone,tv,tf,colr in tb:
        base=len(co);me2=bpy.data.meshes.new('t');me2.from_pydata(tv,[],tf);oo=bpy.data.objects.new('t',me2);S.collection.objects.link(oo);[setattr(q,'use_smooth',True) for q in me2.polygons];bpy.ops.object.select_all(action='DESELECT');oo.select_set(True);o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.join()
        co=np.vstack([co,tv]);C=np.vstack([C,np.tile(colr,(len(tv),1))]);w=np.zeros((len(tv),len(names)));w[:,names.index(bone)]=1;W=np.vstack([W,w])
    me=o.data;at=me.color_attributes.new('Col','FLOAT_COLOR','POINT');at.data.foreach_set('color',np.hstack([np.clip(C,0,1),np.ones((len(C),1))]).astype(np.float32).ravel())
    A=bpy.data.armatures.new('rig');ar=bpy.data.objects.new('rig',A);S.collection.objects.link(ar);bpy.context.view_layer.objects.active=ar;bpy.ops.object.mode_set(mode='EDIT')
    for k in names:x=A.edit_bones.new(k);x.head=bn[k][1];x.tail=mathutils.Vector(bn[k][1])+mathutils.Vector((0,0,.3*L/8))
    for k in names:
        if bn[k][0]:A.edit_bones[k].parent=A.edit_bones[bn[k][0]]
    bpy.ops.object.mode_set(mode='OBJECT');o.parent=ar;mm=o.modifiers.new('a','ARMATURE');mm.object=ar
    for i,k in enumerate(names):
        g=o.vertex_groups.new(name=k)
        for vi in np.nonzero(W[:,i])[0]:g.add([int(vi)],float(W[vi,i]),'REPLACE')
    # gait: every bone turns about its own pivot; the bone points up, so local Z runs along the body and X across it
    F=24;S.render.fps=24;fps=F/b['secs'];T=np.linspace(0,1,F+1);A_=b['amp'];act=bpy.data.actions.new('move');ar.animation_data_create();ar.animation_data.action=act
    def key(k,fr,rx=0,ry=0,rz=0,loc=None): # rx pitch (about side axis), ry roll, rz yaw
        pb=ar.pose.bones.get(k)
        if not pb:return
        m0=pb.bone.matrix_local.to_3x3();R=mathutils.Euler((ry,rx,rz)).to_matrix();pb.rotation_mode='QUATERNION';pb.rotation_quaternion=(m0.inverted()@R@m0).to_quaternion();pb.keyframe_insert('rotation_quaternion',frame=fr)
        if loc is not None:pb.location=m0.inverted()@mathutils.Vector(loc);pb.keyframe_insert('location',frame=fr)
    sn=math.sin;tau=math.tau
    for i,t in enumerate(T):
        fr=i*(24/fps);g=b['gait']
        if g=='walk4':
            for leg,ph in(('huL',0),('fuL',.25),('huR',.5),('fuR',.75)):
                a=(t+ph)*tau;key(leg,fr,rx=-A_*sn(a));lift=max(0,math.cos(a));key(leg[0]+'l'+leg[2],fr,rx=(1 if leg[0]=='h' else -1)*(-A_*1.25*lift*-1 if leg[0]=='h' else A_*-1.25*lift)*1.0)
            key('body',fr,ry=.018*sn(t*tau),loc=(0,0,.012*L/6*sn(t*2*tau)))
            for k,a_,ph in(('neck1',.03,0),('neck2',.03,.1),('neck3',.03,.2),('neck',.05,0),('head',.05,.2),('trunk1',.10,.1),('trunk2',.16,.25)):key(k,fr,rx=a_*sn((t*(2 if k in('neck','head') else 1)+ph)*tau))
            for k,ph in(('tail1',0),('tail2',.12),('tail3',.24)):key(k,fr,rz=.09*sn((t-ph)*tau))
            for s,t_ in((1,'L'),(-1,'R')):key('ear'+t_,fr,rz=s*(.18+.22*sn(t*tau)))
        if g=='walk2':
            for s,ph in(('L',0),('R',.5)):
                a=(t+ph)*tau;key('hu'+s,fr,rx=-A_*sn(a));l=max(0,math.cos(a));key('hl'+s,fr,rx=.75*l);key('hf'+s,fr,rx=-.45*l+.25*max(0,-sn(a)));key('arm'+s,fr,rx=.12*sn(a))
            key('body',fr,ry=.04*sn(t*tau),rz=.03*sn(t*tau),loc=(0,0,.05*sn(t*2*tau)));key('neck',fr,rx=.05*sn(t*2*tau));key('head',fr,rx=-.05*sn(t*2*tau));key('jaw',fr,rx=.12+.06*sn(t*tau))
            for k,ph in(('tail1',0),('tail2',.12),('tail3',.24)):key(k,fr,rz=.10*sn((t-ph)*tau))
        if g=='swim':
            key('body',fr,rx=-.05*sn(t*tau));key('tail1',fr,rx=A_*sn((t-.12)*tau));key('tail2',fr,rx=A_*1.5*sn((t-.25)*tau))
            for s,t_ in((1,'L'),(-1,'R')):key('fluke'+t_,fr,rx=A_*sn((t-.35)*tau));key('fin'+t_,fr,ry=s*.18*sn((t+.2)*tau))
        if g=='fly':
            for s,t_ in((1,'L'),(-1,'R')):key('w1'+t_,fr,ry=s*(.08+A_*sn(t*tau)));key('w2'+t_,fr,ry=s*(-.12+A_*.8*sn((t-.16)*tau)))
            key('body',fr,loc=(0,0,-.05*sn(t*tau)))
    if n=='zz':return
    mt=bpy.data.materials.new(n);mt.use_nodes=True;p=next(x for x in mt.node_tree.nodes if x.type=='BSDF_PRINCIPLED');vc=mt.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='Col';mt.node_tree.links.new(vc.outputs[0],p.inputs['Base Color']);p.inputs['Roughness'].default_value=.45 if n=='whale' else .8;p.inputs['Metallic'].default_value=0;o.data.materials.clear();o.data.materials.append(mt)
    bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=f'o_{n}.glb',use_selection=True,export_animations=True,export_vertex_color='MATERIAL',export_force_sampling=True)
    # look at it
    S.frame_set(5);cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));S.collection.objects.link(cam);S.camera=cam;ce=mathutils.Vector((lo+hi)/2);dv=mathutils.Vector((.75,-1.1,.28 if n not in('gull','ptero','whale') else .8)).normalized();cam.location=ce+dv*float(np.linalg.norm(size))*1.35;cam.rotation_euler=(-dv).to_track_quat('-Z','Y').to_euler();cam.data.lens=62
    l=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN'));l.data.energy=4.5;l.rotation_euler=(.8,.15,.5);S.collection.objects.link(l);wd=bpy.data.worlds.new('w');S.world=wd;wd.use_nodes=True;wd.node_tree.nodes['Background'].inputs[0].default_value=(.45,.6,.8,1);wd.node_tree.nodes['Background'].inputs[1].default_value=.55
    S.render.engine='CYCLES';S.cycles.samples=16;S.cycles.use_denoising=True;S.render.resolution_x=600;S.render.resolution_y=450;S.view_settings.view_transform='Standard';S.render.filepath=f'/home/claude/nature/b_{n}.png';bpy.ops.render.render(write_still=True)
for n in (sys.argv[1:] or B): build(n)
