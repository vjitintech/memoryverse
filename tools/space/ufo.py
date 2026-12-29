import bpy,bmesh,math,random,mathutils,numpy as np
from mathutils import Vector,noise
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;random.seed(4)
def new(n,bm):
    me=bpy.data.meshes.new(n);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(n,me);S.collection.objects.link(o);return o
# hull: turned profile, cut into plates of uneven size with recessed gaps
prof=[(.0,.262),(.20,.258),(.235,.235),(.25,.205),(.33,.190),(.345,.178),(.52,.142),(.535,.130),(.74,.082),(.755,.070),(.90,.036),(.955,.020),(.985,.0),(.985,-.016),(.94,-.030),(.93,-.052),(.905,-.056),(.89,-.044),(.74,-.075),(.725,-.088),(.55,-.115),(.535,-.128),(.40,-.142),(.385,-.120),(.30,-.118),(.285,-.15),(.12,-.165),(.0,-.165)]
N=96;bm=bmesh.new();R=[]
for r,z in prof: R.append([bm.verts.new((r*math.cos(2*math.pi*i/N),r*math.sin(2*math.pi*i/N),z)) for i in range(N)] if r>0 else [bm.verts.new((0,0,z))])
bands={}
for k in range(len(R)-1):
    a,b=R[k],R[k+1]
    for i in range(N):
        j=(i+1)%N
        f=bm.faces.new([a[0],b[i],b[j]] if len(a)==1 else [a[i],b[0],a[j]] if len(b)==1 else [a[i],b[i],b[j],a[j]]); bands.setdefault(k,[]).append(f)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
cut={4:[8],6:[6,9,12,7,14],8:[4,8,5,10,3],10:[6,3],18:[8,5,12],20:[12,6],22:[8]}
def plates(k,widths,depth):
    i=0;L=bands[k]
    while i<N:
        w=min(random.choice(widths),N-i);fs=[f for f in L[i:i+w] if f.is_valid]
        r=bmesh.ops.inset_region(bm,faces=fs,thickness=.0035,depth=0,use_even_offset=True)
        n=random.random();d=depth*(1 if n<.8 else -.8)
        for v in {v for f in fs for v in f.verts}: v.co+=v.normal*0
        r2=bmesh.ops.inset_region(bm,faces=fs,thickness=.0025,depth=d,use_even_offset=True);i+=w
for k,w in cut.items(): plates(k,w,.006)
hull=new('hull',bm)
# surface machinery: hatches, pipes, vents and small housings
def boxat(bm,r,a,z,s,sl):
    M=mathutils.Matrix.Translation((r*math.cos(a),r*math.sin(a),z))@mathutils.Matrix.Rotation(a,4,'Z')@mathutils.Matrix.Rotation(sl,4,'Y')@mathutils.Matrix.Diagonal((*s,1));bmesh.ops.create_cube(bm,size=1,matrix=M)
g=bmesh.new()
for i in range(260):
    a=random.random()*6.283;t=random.random()
    if t<.45: r=random.uniform(.37,.5);z=.186-(r-.345)*.206;sl=.2
    elif t<.75: r=random.uniform(.57,.72);z=.128-(r-.535)*.234;sl=.23
    else: r=random.uniform(.57,.7);z=-.112+(r-.55)*.15;sl=-.15
    if int(a*8/6.283)%2 and t<.75: continue
    boxat(g,r,a,z,(random.choice([.012,.02,.045]),random.choice([.008,.016,.03]),random.uniform(.006,.018)),sl)
for i in range(48):  # vents in the rim trench
    a=i*2*math.pi/48;boxat(g,.93,a,-.041,(.03,.012,.018),0)
for i in range(3):   # landing-leg doors and nozzles beneath
    a=i*2.094+.4;boxat(g,.64,a,-.108,(.17,.085,.012),-.13);bmesh.ops.create_cone(g,segments=20,radius1=.042,radius2=.03,depth=.03,matrix=mathutils.Matrix.Translation((.47*math.cos(a+1),.47*math.sin(a+1),-.142)))
for a in (.9,3.3,5.2): bmesh.ops.create_cone(g,segments=8,radius1=.004,radius2=.0015,depth=.17,matrix=mathutils.Matrix.Translation((.30*math.cos(a),.30*math.sin(a),.27)))
gre=new('gre',g)
def mat(n): m=bpy.data.materials.new(n);m.use_nodes=True;return m,m.node_tree.nodes,m.node_tree.links
def paint(name,base,dark):
    m,n,l=mat(name);p=next(x for x in n if x.type=='BSDF_PRINCIPLED');out=next(x for x in n if x.type=='OUTPUT_MATERIAL')
    tc=n.new('ShaderNodeTexCoord');a=n.new('ShaderNodeTexNoise');a.inputs['Scale'].default_value=5;a.inputs['Detail'].default_value=9;a.inputs['Roughness'].default_value=.68;b=n.new('ShaderNodeTexNoise');b.inputs['Scale'].default_value=46;b.inputs['Detail'].default_value=5
    v=n.new('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=11;v.feature='F1'
    for t in(a,b,v): l.new(tc.outputs['Object'],t.inputs['Vector'])
    ra=n.new('ShaderNodeValToRGB');ra.color_ramp.elements[0].position=.34;ra.color_ramp.elements[0].color=(*dark,1);ra.color_ramp.elements[1].position=.66;ra.color_ramp.elements[1].color=(*base,1);l.new(a.outputs[0],ra.inputs[0])
    mx=n.new('ShaderNodeMixRGB');mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.30;l.new(ra.outputs[0],mx.inputs[1]);bw=n.new('ShaderNodeRGBToBW');l.new(v.outputs['Color'],bw.inputs[0]);l.new(bw.outputs[0],mx.inputs[2])
    m2=n.new('ShaderNodeMixRGB');m2.blend_type='OVERLAY';m2.inputs[0].default_value=.5;l.new(mx.outputs[0],m2.inputs[1]);l.new(b.outputs[0],m2.inputs[2])
    e=n.new('ShaderNodeEmission');l.new(m2.outputs[0],e.inputs[0]);l.new(e.outputs[0],out.inputs[0]);return m
hull.data.materials.append(paint('h',(.80,.81,.82),(.40,.42,.45)));gre.data.materials.append(paint('g',(.5,.5,.5),(.2,.21,.22)))
bpy.ops.object.select_all(action='DESELECT');hull.select_set(True);gre.select_set(True);bpy.context.view_layer.objects.active=hull;bpy.ops.object.join();o=hull;bpy.ops.object.shade_smooth_by_angle(angle=.45)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.1,island_margin=.001);bpy.ops.object.mode_set(mode='OBJECT')
S.render.engine='CYCLES';S.render.bake.margin=3;w=bpy.data.worlds.new('w');S.world=w;w.light_settings.distance=.09
def bake(k,s):
    i=bpy.data.images.new(k,1024,1024)
    for m in o.data.materials: t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=i;m.node_tree.nodes.active=t
    S.cycles.samples=s;bpy.ops.object.bake(type=k);return i,np.array(i.pixels[:],np.float32).reshape(-1,4)
ci,C=bake('EMIT',4);ai,A=bake('AO',48);C[:,:3]*=.12+.88*np.clip(A[:,:1],0,1)**1.7;C[:,3]=1;ci.pixels[:]=C.ravel();ci.update()
m,n,l=mat('hull');p=next(x for x in n if x.type=='BSDF_PRINCIPLED');t=n.new('ShaderNodeTexImage');t.image=ci;l.new(t.outputs[0],p.inputs['Base Color']);p.inputs['Metallic'].default_value=.85;p.inputs['Roughness'].default_value=.36
o.data.materials.clear();o.data.materials.append(m);[setattr(f,'material_index',0) for f in o.data.polygons]
def lamp(name,bm,c,s):
    q=new(name,bm);m,n,l=mat(name);p=next(x for x in n if x.type=='BSDF_PRINCIPLED');p.inputs['Base Color'].default_value=(0,0,0,1);p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=1;q.data.materials.append(m)
b=bmesh.new()
for i in range(36): boxat(b,.977,i*2*math.pi/36,-.008,(.018,.032,.007),0)
lamp('rim',b,(.45,1,.88),1)
b=bmesh.new()
for i in range(18): boxat(b,.2445,i*2*math.pi/18,.219,(.006,.034,.014),.45)
lamp('cabin',b,(1,.72,.38),1)
b=bmesh.new()
for r0,r1,z in((.305,.375,-.1205),(.02,.11,-.1665)):
    A_=[b.verts.new((r0*math.cos(i*math.pi/32),r0*math.sin(i*math.pi/32),z)) for i in range(64)];B_=[b.verts.new((r1*math.cos(i*math.pi/32),r1*math.sin(i*math.pi/32),z)) for i in range(64)]
    for i in range(64): b.faces.new([A_[i],A_[(i+1)%64],B_[(i+1)%64],B_[i]])
lamp('drive',b,(.4,.95,1),1)
b=bmesh.new();bmesh.ops.create_uvsphere(b,u_segments=40,v_segments=20,radius=.198);bmesh.ops.delete(b,geom=[v for v in b.verts if v.co.z<-.001],context='VERTS')
for v in b.verts: v.co.z=v.co.z*.62+.256
d=new('dome',b);[setattr(f,'use_smooth',True) for f in d.data.polygons];m,n,l=mat('dome');p=next(x for x in n if x.type=='BSDF_PRINCIPLED');p.inputs['Base Color'].default_value=(.05,.12,.13,1);p.inputs['Metallic'].default_value=.9;p.inputs['Roughness'].default_value=.06;d.data.materials.append(m)
print('ufo tris',sum(sum(len(p.vertices)-2 for p in q.data.polygons) for q in S.objects if q.type=='MESH'))
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath='/home/claude/space/work/o_ufo.glb',use_selection=True,export_image_format='JPEG',export_jpeg_quality=84)
# asteroids: big shape, craters, boulders
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES'
for v in range(2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6,radius=1);hi=bpy.context.object;me=hi.data;rs=random.Random(v+3);st=Vector((1,.72+.1*v,.62));cr=[(Vector((rs.gauss(0,1),rs.gauss(0,1),rs.gauss(0,1))).normalized(),.07+.38*rs.random()**3) for _ in range(46)]
    for p in me.vertices:
        d=p.co.normalized();q=d*1.0+Vector((v*9,0,0));h=1+.34*noise.fractal(q*.9,1,2,3)+.12*noise.ridged_multi_fractal(q*2.3,.9,2,6,1,2)*.35+.035*noise.fractal(q*14,.8,2,4)
        for c,r in cr:
            t=(d-c).length/r
            if t<1.5: h+=r*.42*((t*t-.8)*.55 if t<1 else 0)+r*.10*math.exp(-((t-1)*4.5)**2)
        p.co=Vector((d.x*st.x,d.y*st.y,d.z*st.z))*h
    bpy.ops.object.shade_smooth();lo=hi.copy();lo.data=me.copy();S.collection.objects.link(lo);bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=lo;lo.select_set(True);dm=lo.modifiers.new('d','DECIMATE');dm.ratio=.045;bpy.ops.object.modifier_apply(modifier='d');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.004);bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.shade_smooth()
    m=bpy.data.materials.new('a');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;p=next(x for x in n if x.type=='BSDF_PRINCIPLED');lo.data.materials.append(m)
    hm=bpy.data.materials.new('hm');hm.use_nodes=True;hn=hm.node_tree.nodes;hl=hm.node_tree.links;hp=next(x for x in hn if x.type=='BSDF_PRINCIPLED');no=hn.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=7;no.inputs['Detail'].default_value=12;no.inputs['Roughness'].default_value=.72;r=hn.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[0].color=(.075,.062,.052,1);r.color_ramp.elements[1].position=.72;r.color_ramp.elements[1].color=(.36,.31,.26,1);hl.new(no.outputs[0],r.inputs[0]);oo=next(x for x in hn if x.type=='OUTPUT_MATERIAL');em=hn.new('ShaderNodeEmission');hl.new(r.outputs[0],em.inputs[0]);me.materials.append(hm)
    S.render.bake.use_selected_to_active=True;S.render.bake.cage_extrusion=.06;S.render.bake.max_ray_distance=.15;hi.select_set(True);bpy.context.view_layer.objects.active=lo;im={}
    for k,cs in(('NORMAL','Non-Color'),('EMIT','sRGB')):
        i=bpy.data.images.new(k+str(v),1024,1024);i.colorspace_settings.name=cs;t=n.new('ShaderNodeTexImage');t.image=i;n.active=t;S.cycles.samples=2
        if k=='EMIT': hl.new(em.outputs[0],oo.inputs[0])
        bpy.ops.object.bake(type=k);im[k]=t
    l.new(im['EMIT'].outputs[0],p.inputs['Base Color']);nm=n.new('ShaderNodeNormalMap');l.new(im['NORMAL'].outputs[0],nm.inputs['Color']);l.new(nm.outputs[0],p.inputs['Normal']);p.inputs['Roughness'].default_value=.95;p.inputs['Metallic'].default_value=0
    bpy.data.objects.remove(hi);lo.name=f'rock{v}'
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath='/home/claude/space/work/o_rocks.glb',use_selection=True,export_image_format='JPEG',export_jpeg_quality=80)
