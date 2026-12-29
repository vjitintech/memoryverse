import bpy,math,random,mathutils,numpy as np,sys
from mathutils import Vector,Matrix,noise
W,H=384,576
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=40;S.cycles.use_denoising=True;S.render.film_transparent=True;S.render.resolution_x=W;S.render.resolution_y=H;S.view_settings.view_transform='Standard';S.cycles.transparent_max_bounces=8
    l=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN'));l.data.energy=4.6;l.data.color=(1,.93,.82);l.data.angle=.05;l.rotation_euler=(.85,.45,.3);S.collection.objects.link(l);w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.72,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=.75;return S
def mat(n,c,c2=None,tr=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;p=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED');p.inputs['Roughness'].default_value=.6
    if c2:
        o=m.node_tree.nodes.new('ShaderNodeObjectInfo');g=m.node_tree.nodes.new('ShaderNodeNewGeometry');r=m.node_tree.nodes.new('ShaderNodeMixRGB');r.inputs[1].default_value=(*c,1);r.inputs[2].default_value=(*c2,1);m.node_tree.links.new(g.outputs['Random Per Island'],r.inputs[0]);m.node_tree.links.new(r.outputs[0],p.inputs['Base Color'])
    else:p.inputs['Base Color'].default_value=(*c,1)
    if tr:p.inputs['Subsurface Weight'].default_value=tr;p.inputs['Subsurface Radius'].default_value=(.03,.05,.01)
    return m
class Geo:
    def __init__(s):s.v=[];s.f=[]
    def quad(s,c,u,w):
        i=len(s.v);s.v+=[c-u*.0,c+u*.5+w,c+u,c+u*.5-w];s.f.append((i,i+1,i+2,i+3))
    def limb(s,a,b,ra,rb,n=7):
        d=(b-a).normalized();u=d.orthogonal().normalized();w=d.cross(u);i=len(s.v)
        for p,r in((a,ra),(b,rb)):
            for k in range(n):t=k/n*math.tau;s.v.append(p+(u*math.cos(t)+w*math.sin(t))*r)
        for k in range(n):s.f.append((i+k,i+(k+1)%n,i+n+(k+1)%n,i+n+k))
    def make(s,S,m):
        me=bpy.data.meshes.new('g');me.from_pydata([tuple(v) for v in s.v],[],s.f);o=bpy.data.objects.new('g',me);o.data.materials.append(m);S.collection.objects.link(o);return o
def rnd(R):
    v=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1)));return v.normalized()
def shoot(S,name,h,w=None,cz=None):
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));S.collection.objects.link(cam);S.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=h;cam.location=(0,-30,h/2 if cz is None else cz);cam.rotation_euler=(math.pi/2,0,0);S.render.filepath=f'/home/claude/nature/t_{name}.png';bpy.ops.render.render(write_still=True)
def conifer(name,snow,seed):
    S=fresh();R=random.Random(seed);wood=Geo();nee=Geo();sn=Geo();HT=9.4
    wood.limb(Vector((0,0,0)),Vector((0,0,HT)),.17,.02)
    z=.9
    while z<HT-.1:
        k=1-(z-.9)/(HT-.9);n=int(5+4*k);L0=(2.15*k**.85+.15)
        for i in range(n):
            a=R.random()*math.tau;L=L0*R.uniform(.72,1.1);d=Vector((math.cos(a),math.sin(a),-.18-.25*k+R.uniform(-.08,.1)));p=Vector((0,0,z+R.uniform(-.1,.1)));q=p+d*L+Vector((0,0,.16*L));wood.limb(p,q,.035*k+.008,.004,4)
            m=int(150*L/2.2*3+40)
            for _ in range(m):
                t=R.random()**.75;c=p.lerp(q,t)-Vector((0,0,.10*math.sin(t*3.14)*L*.5));side=Vector((-d.y,d.x,0)).normalized();spread=(1-t*.7)*.36*L
                c=c+side*R.uniform(-1,1)*spread*.8+Vector((0,0,R.uniform(-.12,.02)*L*.5));u=(d.normalized()*.6+side*R.uniform(-1,1)*.9+Vector((0,0,R.uniform(-.5,.15)))).normalized()*R.uniform(.12,.24);nee.quad(c,u,u.cross(rnd(R)).normalized()*R.uniform(.012,.028))
                if snow and R.random()<.55:cc=c+Vector((0,0,.045));sn.quad(cc,u*1.15,Vector((-u.y,u.x,0)).normalized()*R.uniform(.03,.07))
        z+=.16+.17*k
    wood.make(S,mat('w',(.10,.065,.045)));nee.make(S,mat('n',(.022,.065,.030),(.055,.12,.045)))
    if snow:sn.make(S,mat('s',(.86,.90,.96)))
    shoot(S,name,9.9)
def broad(name,seed,c1,c2):
    S=fresh();R=random.Random(seed);wood=Geo();lf=Geo();tips=[]
    def grow(p,d,L,r,n):
        q=p+d*L;wood.limb(p,q,r,r*.72,7 if n>2 else 4)
        if n<3:tips.append((q,L))
        if n==0:return
        for i in range(R.choice((2,3)) if n>1 else 2):
            e=(d+rnd(R)*.80+Vector((0,0,.10))).normalized();grow(q,e,L*R.uniform(.66,.84),r*.68,n-1)
    grow(Vector((0,0,0)),Vector((.03,.02,1)).normalized(),1.15,.21,5)
    for p,L in tips:
        for _ in range(230):
            v=rnd(R)*(R.random()**.45)*.80;c=p+Vector((v.x,v.y,v.z*.74));u=(rnd(R)+Vector((0,0,-.25))).normalized()*R.uniform(.055,.10);lf.quad(c,u,u.cross(rnd(R)).normalized()*.028)
    wood.make(S,mat('w',(.12,.09,.065)));lf.make(S,mat('l',c1,c2,.25));zs=max(max(v.z for v in lf.v)+.1,max(abs(v.x) for v in lf.v)*2*H/W+.1);shoot(S,name,zs)
def fernpalm(name,seed,h,n,L,frond=1):
    S=fresh();R=random.Random(seed);wood=Geo();lf=Geo();top=Vector((.25*h*.12,0,h))
    if h>.6:
        last=Vector((0,0,0))
        for i in range(1,13):
            t=i/12;p=Vector((math.sin(t*1.6)*.25*h*.12,0,h*t));wood.limb(last,p,.15-.05*(i-1)/12,.16-.05*t,9);last=p
        top=last
    for i in range(n):
        a=i/n*math.tau*2.618*3+R.random()*.3;el=R.uniform(.15,1.15);d=Vector((math.cos(a)*math.cos(el),math.sin(a)*math.cos(el),math.sin(el)));p=top.copy();v=d.copy();LL=L*R.uniform(.75,1.1);st=22;prev=p.copy()
        for s in range(st):
            t=s/st;v=(v+Vector((0,0,-.105*(1-.3*math.sin(el))))).normalized();p=p+v*LL/st;wood.limb(prev,p,.020*(1-t)+.004,.018*(1-t)+.003,4);prev=p.copy();side=v.cross(Vector((0,0,1))).normalized();ln=.55*L/2.2*math.sin((t*.92+.08)*3.14)**.6
            for sg in(1,-1):
                for q in range(2):
                    u=(side*sg+v*.55+Vector((0,0,-.30+R.uniform(-.1,.1)))).normalized()*ln*R.uniform(.85,1.1);lf.quad(p+v*q*LL/st*.5,u,v*.030*L/2.2+Vector((0,0,.008)))
    wood.make(S,mat('w',(.11,.075,.05)));lf.make(S,mat('l',(.035,.10,.022),(.10,.20,.045),.2));zz=max(v.z for v in lf.v)+.08;xx=max(abs(v.x) for v in lf.v)*2*H/W+.1;shoot(S,name,max(zz,xx))
def grass(name,seed):
    S=fresh();R=random.Random(seed);g=Geo();fl=Geo()
    for i in range(620):
        a=R.random()*math.tau;r=abs(R.gauss(0,.13));p=Vector((math.cos(a)*r,math.sin(a)*r,-.02));lean=R.uniform(.05,.75)*(r/.13*.5+.45);h=R.uniform(.55,1.15)*(1-.35*min(1,lean));b=Vector((math.cos(a),math.sin(a),0))*lean;w=R.uniform(.006,.012);last=p;n=7
        for k in range(1,n+1):
            t=k/n;q=p+Vector((0,0,h*(t-.28*lean*t*t)))+b*t**1.7*h;i0=len(g.v);s1=w*(1-t*.92);s0=w*(1-(t-1/n)*.92);g.v+=[last-Vector((s0,0,0)),last+Vector((s0,0,0)),q+Vector((s1,0,0)),q-Vector((s1,0,0))];g.f.append((i0,i0+1,i0+2,i0+3));last=q
        if R.random()<.05:
            for _ in range(7):u=rnd(R)*.022;fl.quad(last,u,u.cross(rnd(R)).normalized()*.011)
    g.make(S,mat('g',(.030,.075,.015),(.10,.15,.035),.2));fl.make(S,mat('f',(.75,.70,.55),(.80,.50,.16)));shoot(S,name,1.62)
J=dict(pine=lambda:conifer('pine',0,3),snowpine=lambda:conifer('snowpine',1,8),oak=lambda:broad('oak',5,(.045,.10,.022),(.12,.19,.04)),autumn=lambda:broad('autumn',12,(.34,.13,.02),(.55,.30,.04)),palm=lambda:fernpalm('palm',4,4.6,30,2.5),fern=lambda:fernpalm('fern',7,.12,22,1.5),grass=lambda:grass('grass',2),cycad=lambda:fernpalm('cycad',9,1.3,34,1.9))
for n in(sys.argv[1:] or J):J[n]();print(n,flush=True)
